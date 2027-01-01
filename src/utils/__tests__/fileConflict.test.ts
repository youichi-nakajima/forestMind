import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

interface FileConflictModule {
  computeContentHash: (content: string) => string;
  detectExternalConflict: (
    diskContent: string,
    expectedHash?: string
  ) => { hasConflict: boolean; diskHash: string };
}

const require = createRequire(import.meta.url);
const { computeContentHash, detectExternalConflict } = require('../../../electron/fileConflict.cjs') as FileConflictModule;

describe('electron fileConflict', () => {
  it('computes deterministic SHA-256 hex hashes for UTF-8 content including Japanese text', () => {
    const hashA = computeContentHash('<map><node TEXT="テストマップ"/></map>');
    const hashB = computeContentHash('<map><node TEXT="テストマップ"/></map>');
    const hashC = computeContentHash('<map><node TEXT="別マップ"/></map>');

    expect(hashA).toMatch(/^[0-9a-f]{64}$/);
    expect(hashA).toBe(hashB);
    expect(hashA).not.toBe(hashC);
  });

  it('detects conflict only when expectedHash is provided and differs from disk hash', () => {
    const content = '<map version="1.0.1"><node ID="ID_1" TEXT="Root"/></map>';
    const expectedHash = computeContentHash(content);

    expect(detectExternalConflict(content, expectedHash)).toEqual({
      hasConflict: false,
      diskHash: expectedHash,
    });

    const modified = '<map version="1.0.1"><node ID="ID_1" TEXT="Edited externally"/></map>';
    const res = detectExternalConflict(modified, expectedHash);
    expect(res.hasConflict).toBe(true);
    expect(res.diskHash).toBe(computeContentHash(modified));

    expect(detectExternalConflict(modified, undefined)).toEqual({
      hasConflict: false,
      diskHash: computeContentHash(modified),
    });
    expect(detectExternalConflict(modified, '')).toEqual({
      hasConflict: false,
      diskHash: computeContentHash(modified),
    });
  });
});
