import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

interface ScannedMmFile {
  filePath: string;
  fileName: string;
  relativePath: string;
  xmlContent: string;
  fileSize: number;
  modifiedTimeMs?: number;
}

interface ScanFolderResult {
  rootDir: string;
  dirName: string;
  files: ScannedMmFile[];
}

interface ScanTemplatesResult {
  forestFolderPath: string;
  templatesDir: string;
  files: ScannedMmFile[];
}

interface FolderScannerModule {
  scanMmDirectory: (rootDir: string) => Promise<ScanFolderResult>;
  scanMmDirectoryLimited: (
    rootDir: string,
    options?: {
      maxDepth?: number;
      maxFiles?: number;
      maxFileBytes?: number;
      skipTemplatesDir?: boolean;
    }
  ) => Promise<ScanFolderResult & { truncated: boolean }>;
  scanForestTemplatesDirectory: (forestFolderPath: string) => Promise<ScanTemplatesResult>;
}

const require = createRequire(import.meta.url);
const {
  scanMmDirectory,
  scanMmDirectoryLimited,
  scanForestTemplatesDirectory,
} = require('../../../electron/folderScanner.cjs') as FolderScannerModule;

describe('electron folderScanner', () => {
  let tempRoot: string;

  beforeEach(() => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'forestmind-scan-'));
  });

  afterEach(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it('recursively finds .mm files and skips non-.mm, hidden, and $-prefixed entries', async () => {
    const rootMm = path.join(tempRoot, 'root-map.mm');
    const nestedDir = path.join(tempRoot, 'sub', 'deep');
    const hiddenDir = path.join(tempRoot, '.git');
    const sysDir = path.join(tempRoot, '$RECYCLE.BIN');

    fs.mkdirSync(nestedDir, { recursive: true });
    fs.mkdirSync(hiddenDir, { recursive: true });
    fs.mkdirSync(sysDir, { recursive: true });

    const deepMm = path.join(nestedDir, 'Project.MM');
    fs.writeFileSync(rootMm, '<map version="1.0.1"><node ID="1" TEXT="Root"/></map>', 'utf8');
    fs.writeFileSync(deepMm, '<map version="1.0.1"><node ID="2" TEXT="Deep"/></map>', 'utf8');
    fs.writeFileSync(path.join(tempRoot, 'notes.md'), '# ignore me', 'utf8');
    fs.writeFileSync(path.join(tempRoot, '.hidden.mm'), '<map/>', 'utf8');
    fs.writeFileSync(path.join(tempRoot, '$temp.mm'), '<map/>', 'utf8');
    fs.writeFileSync(path.join(hiddenDir, 'ignored.mm'), '<map/>', 'utf8');
    fs.writeFileSync(path.join(sysDir, 'ignored2.mm'), '<map/>', 'utf8');

    const result = await scanMmDirectory(tempRoot);

    expect(result.rootDir).toBe(path.resolve(tempRoot));
    expect(result.dirName).toBe(path.basename(tempRoot));
    expect(result.files).toHaveLength(2);

    const byName = new Map(result.files.map(f => [f.fileName, f]));
    expect(byName.get('root-map.mm')).toEqual({
      filePath: rootMm,
      fileName: 'root-map.mm',
      relativePath: '.',
      xmlContent: '<map version="1.0.1"><node ID="1" TEXT="Root"/></map>',
      fileSize: Buffer.byteLength('<map version="1.0.1"><node ID="1" TEXT="Root"/></map>', 'utf8'),
      modifiedTimeMs: expect.any(Number),
    });
    expect(byName.get('Project.MM')).toEqual({
      filePath: deepMm,
      fileName: 'Project.MM',
      relativePath: 'sub/deep',
      xmlContent: '<map version="1.0.1"><node ID="2" TEXT="Deep"/></map>',
      fileSize: Buffer.byteLength('<map version="1.0.1"><node ID="2" TEXT="Deep"/></map>', 'utf8'),
      modifiedTimeMs: expect.any(Number),
    });
    expect(byName.get('root-map.mm')?.modifiedTimeMs).toBeGreaterThan(0);
  });

  it('skips symbolic links safely if symlinks are supported', async () => {
    const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forestmind-outside-'));
    try {
      const outsideMm = path.join(outsideDir, 'outside.mm');
      fs.writeFileSync(outsideMm, '<map version="1.0.1"><node ID="1" TEXT="Outside"/></map>', 'utf8');

      let symlinkCreated = false;
      try {
        fs.symlinkSync(outsideMm, path.join(tempRoot, 'link.mm'));
        symlinkCreated = true;
      } catch {
        symlinkCreated = false;
      }

      const localMm = path.join(tempRoot, 'local.mm');
      fs.writeFileSync(localMm, '<map version="1.0.1"><node ID="2" TEXT="Local"/></map>', 'utf8');

      const result = await scanMmDirectory(tempRoot);
      if (symlinkCreated) {
        expect(result.files.map(f => f.fileName)).toEqual(['local.mm']);
      } else {
        expect(result.files.map(f => f.fileName)).toEqual(['local.mm']);
      }
    } finally {
      fs.rmSync(outsideDir, { recursive: true, force: true });
    }
  });

  it('throws when the target directory does not exist or is not a directory', async () => {
    await expect(scanMmDirectory(path.join(tempRoot, 'missing'))).rejects.toThrow(
      'Directory not found'
    );

    const filePath = path.join(tempRoot, 'plain.mm');
    fs.writeFileSync(filePath, '<map/>', 'utf8');
    await expect(scanMmDirectory(filePath)).rejects.toThrow('Path is not a directory');
  });

  it('excludes _templates directory from normal scanMmDirectory and reads it via scanForestTemplatesDirectory', async () => {
    const normalMm = path.join(tempRoot, 'main.mm');
    const templatesDir = path.join(tempRoot, '_templates');
    const nestedTemplatesDir = path.join(templatesDir, 'weekly');
    fs.mkdirSync(nestedTemplatesDir, { recursive: true });

    const tpl1 = path.join(templatesDir, '日報.mm');
    const tpl2 = path.join(nestedTemplatesDir, '振り返り.mm');
    fs.writeFileSync(normalMm, '<map version="1.0.1"><node ID="1" TEXT="Main"/></map>', 'utf8');
    fs.writeFileSync(tpl1, '<map version="1.0.1"><node ID="2" TEXT="日報"/></map>', 'utf8');
    fs.writeFileSync(tpl2, '<map version="1.0.1"><node ID="3" TEXT="振り返り"/></map>', 'utf8');

    const normalScan = await scanMmDirectory(tempRoot);
    expect(normalScan.files.map(f => f.fileName)).toEqual(['main.mm']);

    const tplScan = await scanForestTemplatesDirectory(tempRoot);
    expect(tplScan.templatesDir).toBe(path.resolve(templatesDir));
    expect(tplScan.files.map(f => f.fileName).sort()).toEqual(['振り返り.mm', '日報.mm']);

    const emptyForest = path.join(tempRoot, 'empty-forest');
    fs.mkdirSync(emptyForest, { recursive: true });
    const emptyScan = await scanForestTemplatesDirectory(emptyForest);
    expect(emptyScan.files).toEqual([]);
  });

  it('scans with BFS depth limit, skips excluded/oversized entries, and sets truncated when maxFiles is reached', async () => {
    const level1Dir = path.join(tempRoot, 'sub1');
    const level2Dir = path.join(level1Dir, 'sub2');
    const level3Dir = path.join(level2Dir, 'sub3');
    const nodeModulesDir = path.join(tempRoot, 'node_modules');
    const templatesDir = path.join(tempRoot, '_templates');

    fs.mkdirSync(level3Dir, { recursive: true });
    fs.mkdirSync(nodeModulesDir, { recursive: true });
    fs.mkdirSync(templatesDir, { recursive: true });

    const smallXml = '<map version="1.0.1"><node ID="1" TEXT="Ok"/></map>';
    fs.writeFileSync(path.join(tempRoot, 'sibling-a.mm'), smallXml, 'utf8');
    fs.writeFileSync(path.join(tempRoot, 'sibling-b.mm'), smallXml, 'utf8');
    fs.writeFileSync(path.join(tempRoot, 'oversized.mm'), 'x'.repeat(200), 'utf8');
    fs.writeFileSync(path.join(level1Dir, 'depth1.mm'), smallXml, 'utf8');
    fs.writeFileSync(path.join(level2Dir, 'depth2.mm'), smallXml, 'utf8');
    fs.writeFileSync(path.join(level3Dir, 'depth3.mm'), smallXml, 'utf8');
    fs.writeFileSync(path.join(nodeModulesDir, 'pkg.mm'), smallXml, 'utf8');
    fs.writeFileSync(path.join(templatesDir, 'tpl.mm'), smallXml, 'utf8');

    const bounded = await scanMmDirectoryLimited(tempRoot, {
      maxDepth: 2,
      maxFiles: 10,
      maxFileBytes: 120,
    });
    expect(bounded.truncated).toBe(false);
    expect(bounded.files.map(f => f.fileName).sort()).toEqual([
      'depth1.mm',
      'depth2.mm',
      'sibling-a.mm',
      'sibling-b.mm',
    ]);

    // BFS must prioritize root siblings before nested subdirectories when capped
    const capped = await scanMmDirectoryLimited(tempRoot, {
      maxDepth: 2,
      maxFiles: 2,
      maxFileBytes: 120,
    });
    expect(capped.truncated).toBe(true);
    expect(capped.files.map(f => f.fileName).sort()).toEqual(['sibling-a.mm', 'sibling-b.mm']);
  });
});
