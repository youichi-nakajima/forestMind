import { beforeEach, describe, expect, it } from 'vitest';
import type { MapTab } from '../../hooks/useMindMap';
import type { FreeMindMap, FreeMindNode } from '../../types/freemind';
import type { ActiveForestFolderData } from '../../types/workspace';
import {
  buildSearchResultLink,
  collectSideSearchSources,
  executeSideSearch,
  loadSideSearchLinkMode,
  saveSideSearchLinkMode,
  STORAGE_KEY_SIDE_SEARCH_LINK_MODE,
} from '../sideSearchPanel';

function makeNode(overrides: Partial<FreeMindNode> & { id: string; text: string }): FreeMindNode {
  return {
    icons: [],
    attributes: [],
    arrowLinks: [],
    hooks: [],
    children: [],
    ...overrides,
  };
}

function makeMap(root: FreeMindNode): FreeMindMap {
  return { version: '1.0.1', root };
}

function makeTab(overrides: Partial<MapTab> & { id: string; title: string; map: FreeMindMap }): MapTab {
  return {
    past: [],
    future: [],
    selectedNodeId: overrides.map.root.id,
    ...overrides,
  };
}

describe('sideSearchPanel helpers', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('persists and restores link apply mode safely', () => {
    expect(loadSideSearchLinkMode()).toBe('replace-selected');
    saveSideSearchLinkMode('add-child');
    expect(window.localStorage.getItem(STORAGE_KEY_SIDE_SEARCH_LINK_MODE)).toBe('add-child');
    expect(loadSideSearchLinkMode()).toBe('add-child');

    window.localStorage.setItem(STORAGE_KEY_SIDE_SEARCH_LINK_MODE, 'invalid-mode');
    expect(loadSideSearchLinkMode()).toBe('replace-selected');
  });

  it('collects sources with open-tab precedence over scanned forest folders and respects scope', () => {
    const openMap = makeMap(makeNode({ id: 'open-root', text: 'Alpha (Edited)' }));
    const diskMapSame = makeMap(makeNode({ id: 'disk-root', text: 'Alpha (Disk)' }));
    const diskMapOther = makeMap(makeNode({ id: 'other-root', text: 'Beta' }));

    const tabs: MapTab[] = [
      makeTab({
        id: 'tab-a',
        title: 'Alpha',
        filePath: 'C:/Forest/alpha.mm',
        map: openMap,
      }),
      makeTab({
        id: 'tab-unsaved',
        title: 'Scratch',
        map: makeMap(makeNode({ id: 'scratch-root', text: 'Scratch' })),
      }),
    ];

    const folders: ActiveForestFolderData[] = [
      {
        folderPath: 'C:/Forest',
        name: 'Forest',
        scannedAt: 1000,
        files: [
          {
            filePath: 'C:\\Forest\\ALPHA.mm',
            fileName: 'alpha.mm',
            relativePath: '.',
            map: diskMapSame,
            fileSize: 100,
          },
          {
            filePath: 'C:/Forest/sub/beta.mm',
            fileName: 'beta.mm',
            relativePath: 'sub',
            map: diskMapOther,
            fileSize: 120,
          },
        ],
      },
    ];

    const allSources = collectSideSearchSources({
      tabs,
      activeTabId: 'tab-a',
      scannedForestFolders: folders,
      scope: 'all',
    });
    expect(allSources).toHaveLength(3);
    expect(allSources.find(s => s.fileName.toLowerCase() === 'alpha.mm')?.map.root.text).toBe(
      'Alpha (Edited)'
    );

    const openOnly = collectSideSearchSources({
      tabs,
      activeTabId: 'tab-a',
      scannedForestFolders: folders,
      scope: 'open-tabs',
    });
    expect(openOnly).toHaveLength(2);

    const currentOnly = collectSideSearchSources({
      tabs,
      activeTabId: 'tab-a',
      scannedForestFolders: folders,
      scope: 'current-map',
    });
    expect(currentOnly).toHaveLength(1);
    expect(currentOnly[0].tabId).toBe('tab-a');
  });

  it('returns map list on empty query and filtered/ranked/truncated hits on keyword or icon', () => {
    const mapA = makeMap(
      makeNode({
        id: 'a-root',
        text: 'Project Plan',
        modified: 100,
        children: [
          makeNode({
            id: 'a-note',
            text: 'Overview',
            noteHtml: '<html><body><p>Contains roadmap details</p></body></html>',
            modified: 200,
          }),
          makeNode({
            id: 'a-exact',
            text: 'Roadmap',
            icons: [{ builtin: 'yes' }],
            modified: 150,
          }),
        ],
      })
    );
    const mapB = makeMap(
      makeNode({
        id: 'b-root',
        text: 'Archive',
        modified: 500,
        children: [
          makeNode({ id: 'b-1', text: 'Roadmap Q1', modified: 300 }),
          makeNode({ id: 'b-2', text: 'Roadmap Q2', modified: 400 }),
        ],
      })
    );

    const sources = collectSideSearchSources({
      tabs: [
        makeTab({
          id: 'tab-a',
          title: 'Plan',
          filePath: 'C:/Forest/plan.mm',
          map: mapA,
        }),
      ],
      activeTabId: 'tab-a',
      scannedForestFolders: [
        {
          folderPath: 'C:/Forest',
          name: 'Forest',
          scannedAt: 1000,
          files: [
            {
              filePath: 'C:/Forest/archive.mm',
              fileName: 'archive.mm',
              relativePath: '.',
              map: mapB,
              fileSize: 200,
            },
          ],
        },
      ],
      scope: 'all',
    });

    const listRes = executeSideSearch(sources, { keyword: '' }, { activeTabId: 'tab-a', activeFilePath: 'C:/Forest/plan.mm' });
    expect(listRes.isMapListMode).toBe(true);
    expect(listRes.hits).toHaveLength(2);
    expect(listRes.hits[0].isCurrentMap).toBe(true);
    expect(listRes.hits[0].isRootNode).toBe(true);

    const kwRes = executeSideSearch(
      sources,
      { keyword: 'roadmap' },
      { activeTabId: 'tab-a', activeFilePath: 'C:/Forest/plan.mm', maxResults: 3 }
    );
    expect(kwRes.isMapListMode).toBe(false);
    expect(kwRes.totalCount).toBe(4);
    expect(kwRes.truncated).toBe(true);
    expect(kwRes.hits).toHaveLength(3);
    // Exact match ranks first
    expect(kwRes.hits[0].nodeId).toBe('a-exact');
    expect(kwRes.hits[0].breadcrumbPath).toBe('Project Plan > Roadmap');

    const iconRes = executeSideSearch(
      sources,
      { keyword: '', iconBuiltin: 'yes' },
      { activeTabId: 'tab-a', activeFilePath: 'C:/Forest/plan.mm' }
    );
    expect(iconRes.isMapListMode).toBe(false);
    expect(iconRes.hits.map(h => h.nodeId)).toEqual(['a-exact']);
  });

  it('builds root and node links for same-map, relative file, absolute file, unsaved tab, and unlinkable hits', () => {
    const dummyMap = makeMap(makeNode({ id: 'r', text: 'Target Map' }));
    const baseHit = {
      id: 'h1',
      sourceKind: 'forest-folder' as const,
      fileName: 'b.mm',
      relativePath: 'sub',
      mapTitle: 'Target Map',
      rootNodeId: 'ID_ROOT',
      nodeId: 'ID_CHILD',
      nodeText: 'Child Topic',
      breadcrumbPath: 'Target Map > Child Topic',
      isRootNode: false,
      isCurrentMap: false,
      icons: [],
      map: dummyMap,
    };

    // Same map
    expect(
      buildSearchResultLink({
        hit: { ...baseHit, tabId: 'tab-1', filePath: 'C:/Forest/a.mm', isCurrentMap: true },
        linkKind: 'root',
        activeTabId: 'tab-1',
        activeFilePath: 'C:/Forest/a.mm',
      })
    ).toEqual({ link: '#ID_ROOT', label: 'Target Map' });

    expect(
      buildSearchResultLink({
        hit: { ...baseHit, tabId: 'tab-1', filePath: 'C:/Forest/a.mm', isCurrentMap: true },
        linkKind: 'node',
        activeTabId: 'tab-1',
        activeFilePath: 'C:/Forest/a.mm',
      })
    ).toEqual({ link: '#ID_CHILD', label: 'Child Topic' });

    // Saved file -> saved file (relative path)
    expect(
      buildSearchResultLink({
        hit: { ...baseHit, filePath: 'C:/Forest/sub/b.mm' },
        linkKind: 'root',
        activeTabId: 'tab-1',
        activeFilePath: 'C:/Forest/a.mm',
      })
    ).toEqual({ link: './sub/b.mm', label: 'Target Map' });

    expect(
      buildSearchResultLink({
        hit: { ...baseHit, filePath: 'C:/Forest/sub/b.mm' },
        linkKind: 'node',
        activeTabId: 'tab-1',
        activeFilePath: 'C:/Forest/a.mm',
      })
    ).toEqual({ link: './sub/b.mm#ID_CHILD', label: 'Child Topic' });

    // Unsaved active tab -> saved file (normalized path)
    expect(
      buildSearchResultLink({
        hit: { ...baseHit, filePath: 'C:\\Forest\\sub\\b.mm' },
        linkKind: 'node',
        activeTabId: 'tab-unsaved',
      })
    ).toEqual({ link: 'C:/Forest/sub/b.mm#ID_CHILD', label: 'Child Topic' });

    // Unsaved target tab -> forest:// URI
    expect(
      buildSearchResultLink({
        hit: { ...baseHit, tabId: 'tab-2', filePath: undefined },
        linkKind: 'root',
        activeTabId: 'tab-1',
      })
    ).toEqual({ link: 'forest://tab-2', label: 'Target Map' });

    expect(
      buildSearchResultLink({
        hit: { ...baseHit, tabId: 'tab-2', filePath: undefined },
        linkKind: 'node',
        activeTabId: 'tab-1',
      })
    ).toEqual({ link: 'forest://tab-2#ID_CHILD', label: 'Child Topic' });

    // Neither filePath nor tabId -> null
    expect(
      buildSearchResultLink({
        hit: { ...baseHit, tabId: undefined, filePath: undefined },
        linkKind: 'node',
        activeTabId: 'tab-1',
      })
    ).toBeNull();
  });
});
