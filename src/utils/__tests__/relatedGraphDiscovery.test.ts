import { describe, expect, it, vi } from 'vitest';
import type { MapTab } from '../../hooks/useMindMap';
import type {
  ElectronGraphContextScanResult,
  ElectronGraphReadMmResult,
} from '../../types/electron';
import type { FreeMindMap } from '../../types/freemind';
import { discoverRelatedForestMaps, isPathWithinFolder } from '../relatedGraphDiscovery';

function makeXml(id: string, title: string, link?: string): string {
  const child = link
    ? `<node ID="${id}_c" TEXT="Link" LINK="${link}"/>`
    : `<node ID="${id}_c" TEXT="Detail"/>`;
  return `<map version="1.0.1"><node ID="${id}" TEXT="${title}">${child}</node></map>`;
}

function makeTab(id: string, title: string, filePath?: string, link?: string): MapTab {
  const map: FreeMindMap = {
    version: '1.0.1',
    root: {
      id: `${id}_r`,
      text: title,
      icons: [],
      attributes: [],
      arrowLinks: [],
      hooks: [],
      children: link
        ? [
            {
              id: `${id}_c`,
              text: 'Link',
              link,
              icons: [],
              attributes: [],
              arrowLinks: [],
              hooks: [],
              children: [],
            },
          ]
        : [],
    },
  };
  return {
    id,
    title,
    filePath,
    map,
    past: [],
    future: [],
    selectedNodeId: `${id}_r`,
  };
}

describe('relatedGraphDiscovery', () => {
  it('checks directory containment respecting path boundaries', () => {
    expect(isPathWithinFolder('C:\\forest\\sub\\a.mm', 'C:\\forest')).toBe(true);
    expect(isPathWithinFolder('C:\\forest\\a.mm', 'C:\\forest\\')).toBe(true);
    expect(isPathWithinFolder('C:\\forest-other\\a.mm', 'C:\\forest')).toBe(false);
    expect(isPathWithinFolder('C:\\forest', 'C:\\forest')).toBe(false);
  });

  it('recursively loads outgoing unopened .mm links with cycle, missing-file, and invalid-XML guards', async () => {
    const tabs = [makeTab('tab_a', 'Map A', 'C:\\proj\\a.mm', '../ext/b.mm')];

    const files = new Map<string, ElectronGraphReadMmResult>([
      [
        '../ext/b.mm',
        {
          ok: true,
          filePath: 'C:\\ext\\b.mm',
          fileName: 'b.mm',
          xmlContent: makeXml('B', 'Map B', './c.mm'),
          fileSize: 100,
          modifiedTimeMs: 1000,
        },
      ],
      [
        './c.mm',
        {
          ok: true,
          filePath: 'C:\\ext\\c.mm',
          fileName: 'c.mm',
          // Cycle back to A plus broken link and malformed XML target
          xmlContent:
            '<map version="1.0.1"><node ID="C" TEXT="Map C">' +
            '<node ID="C1" TEXT="Back" LINK="../proj/a.mm"/>' +
            '<node ID="C2" TEXT="Missing" LINK="./missing.mm"/>' +
            '<node ID="C3" TEXT="Broken" LINK="./broken.mm"/>' +
            '</node></map>',
          fileSize: 120,
          modifiedTimeMs: 2000,
        },
      ],
      [
        './broken.mm',
        {
          ok: true,
          filePath: 'C:\\ext\\broken.mm',
          fileName: 'broken.mm',
          xmlContent: '<not-valid-xml',
          fileSize: 20,
        },
      ],
    ]);

    const readMmFile = vi.fn(async (targetPath: string): Promise<ElectronGraphReadMmResult> => {
      return (
        files.get(targetPath) || {
          ok: false,
          code: 'NOT_FOUND',
          error: 'not found',
        }
      );
    });

    const result = await discoverRelatedForestMaps({
      tabs,
      activeTabId: 'tab_a',
      scope: 'related',
      anchorNodeId: 'tab:tab_a',
      readMmFile,
    });

    expect(result.linkedFileCount).toBe(2);
    expect(result.discoveredMaps.map(d => d.fileName)).toEqual(['b.mm', 'c.mm']);
    expect(result.discoveredMaps.every(d => d.sourceKind === 'linked-file')).toBe(true);
    // Should not re-fetch open tab a.mm
    expect(readMmFile).not.toHaveBeenCalledWith('../proj/a.mm', expect.anything());
  });

  it('enforces maxLinkDepth and maxLinkedFiles caps', async () => {
    const tabs = [makeTab('tab_1', 'One', 'C:\\chain\\m1.mm', './m2.mm')];
    const readMmFile = vi.fn(async (targetPath: string): Promise<ElectronGraphReadMmResult> => {
      const m = targetPath.match(/m(\d+)\.mm/);
      const num = m ? Number(m[1]) : 0;
      return {
        ok: true,
        filePath: `C:\\chain\\m${num}.mm`,
        fileName: `m${num}.mm`,
        xmlContent: makeXml(`M${num}`, `Map ${num}`, `./m${num + 1}.mm`),
        fileSize: 50,
      };
    });

    const depthLimited = await discoverRelatedForestMaps({
      tabs,
      activeTabId: 'tab_1',
      scope: 'related',
      readMmFile,
      maxLinkDepth: 2,
      maxLinkedFiles: 10,
    });
    expect(depthLimited.discoveredMaps.map(d => d.fileName)).toEqual(['m2.mm', 'm3.mm']);

    const countLimited = await discoverRelatedForestMaps({
      tabs,
      activeTabId: 'tab_1',
      scope: 'related',
      readMmFile,
      maxLinkDepth: 5,
      maxLinkedFiles: 1,
    });
    expect(countLimited.discoveredMaps.map(d => d.fileName)).toEqual(['m2.mm']);
  });

  it('combines context folder scan (backlink sibling) with recursive outgoing link loading from that sibling', async () => {
    const tabs = [makeTab('tab_main', 'Main', 'C:\\notes\\main.mm')];

    const scanContextFolder = vi.fn(
      async (): Promise<ElectronGraphContextScanResult> => ({
        ok: true,
        source: 'same-folder',
        folderPath: 'C:\\notes',
        folderName: 'notes',
        truncated: false,
        files: [
          {
            filePath: 'C:\\notes\\main.mm',
            fileName: 'main.mm',
            relativePath: '.',
            xmlContent: makeXml('MAIN_DISK', 'Main Disk'),
            fileSize: 50,
          },
          {
            filePath: 'C:\\notes\\sibling-backlink.mm',
            fileName: 'sibling-backlink.mm',
            relativePath: '.',
            xmlContent:
              '<map version="1.0.1"><node ID="SIB" TEXT="Sibling">' +
              '<node ID="SIB1" TEXT="ToMain" LINK="./main.mm"/>' +
              '<node ID="SIB2" TEXT="ToExt" LINK="../external/ref.mm"/>' +
              '</node></map>',
            fileSize: 100,
          },
          {
            filePath: 'C:\\notes\\unrelated.mm',
            fileName: 'unrelated.mm',
            relativePath: '.',
            xmlContent: makeXml('UNREL', 'Unrelated', '../external/should-not-load.mm'),
            fileSize: 80,
          },
        ],
      })
    );

    const readMmFile = vi.fn(async (targetPath: string): Promise<ElectronGraphReadMmResult> => {
      if (targetPath === '../external/ref.mm') {
        return {
          ok: true,
          filePath: 'C:\\external\\ref.mm',
          fileName: 'ref.mm',
          xmlContent: makeXml('REF', 'External Ref'),
          fileSize: 60,
        };
      }
      return { ok: false, code: 'NOT_FOUND', error: 'not found' };
    });

    const result = await discoverRelatedForestMaps({
      tabs,
      activeTabId: 'tab_main',
      scope: 'related',
      anchorNodeId: 'tab:tab_main',
      readMmFile,
      scanContextFolder,
    });

    expect(result.contextSource).toBe('same-folder');
    expect(result.contextFolderName).toBe('notes');
    expect(result.linkedFileCount).toBe(1);
    expect(result.discoveredMaps.some(d => d.fileName === 'sibling-backlink.mm')).toBe(true);
    expect(result.discoveredMaps.some(d => d.fileName === 'ref.mm' && d.sourceKind === 'linked-file')).toBe(true);
    // Unrelated sibling's outgoing link should NOT be followed in related scope
    expect(readMmFile).not.toHaveBeenCalledWith('../external/should-not-load.mm', expect.anything());
  });

  it('skips context folder scan in all scope and when activeForestFolder already covers anchor', async () => {
    const tabs = [makeTab('tab_a', 'Map A', 'C:\\forest\\a.mm')];
    const scanContextFolder = vi.fn();

    await discoverRelatedForestMaps({
      tabs,
      activeTabId: 'tab_a',
      scope: 'all',
      scanContextFolder,
    });
    expect(scanContextFolder).not.toHaveBeenCalled();

    await discoverRelatedForestMaps({
      tabs,
      activeTabId: 'tab_a',
      scope: 'related',
      activeForestFolder: {
        folderPath: 'C:\\forest',
        name: 'forest',
        scannedAt: 100,
        files: [],
      },
      scanContextFolder,
    });
    expect(scanContextFolder).not.toHaveBeenCalled();
  });

  it('returns empty result cleanly when AbortSignal is aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const scanContextFolder = vi.fn();
    const readMmFile = vi.fn();

    const result = await discoverRelatedForestMaps({
      tabs: [makeTab('tab_a', 'Map A', 'C:\\forest\\a.mm', './b.mm')],
      activeTabId: 'tab_a',
      scope: 'related',
      readMmFile,
      scanContextFolder,
      signal: controller.signal,
    });

    expect(result.discoveredMaps).toEqual([]);
    expect(scanContextFolder).not.toHaveBeenCalled();
    expect(readMmFile).not.toHaveBeenCalled();
  });

  it('skips redundant scanContextFolder when anchor file is inside any provided forestFolders entry', async () => {
    const scanContextFolder = vi.fn();
    const tabs = [makeTab('tab_b', 'Map B', 'C:\\forest2\\b.mm')];

    await discoverRelatedForestMaps({
      tabs,
      activeTabId: 'tab_b',
      scope: 'related',
      forestFolders: [
        {
          folderPath: 'C:\\forest1',
          name: 'forest1',
          scannedAt: 100,
          files: [],
        },
        {
          folderPath: 'C:\\forest2',
          name: 'forest2',
          scannedAt: 100,
          files: [],
        },
      ],
      scanContextFolder,
    });

    expect(scanContextFolder).not.toHaveBeenCalled();
  });
});
