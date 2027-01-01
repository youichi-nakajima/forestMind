import { describe, expect, it } from 'vitest';
import type { FreeMindMap, FreeMindNode } from '../../types/freemind';
import {
  cleanupDanglingArrowLinks,
  cloneMindMap,
  collectSubtreeIds,
  getNodePlainText,
  getRootChildEffectiveSide,
  moveRootChildToSide,
  nodeMatchesKeyword,
  pruneTopLevelTargetNodes,
  sanitizeDownloadFileName,
  setSubtreePosition,
} from '../treeUtils';

function makeNode(
  id: string,
  text: string,
  overrides: Partial<FreeMindNode> = {}
): FreeMindNode {
  return {
    id,
    text,
    icons: [],
    attributes: [],
    arrowLinks: [],
    hooks: [],
    children: [],
    ...overrides,
  };
}

describe('treeUtils', () => {
  it('sanitizeDownloadFileName strips illegal characters, control chars, and trailing dots/spaces', () => {
    expect(sanitizeDownloadFileName('My: Map / v2?*<>|"test"')).toBe('My_ Map _ v2______test_');
    expect(sanitizeDownloadFileName('hello\u0000\u001fworld..  ')).toBe('hello__world');
    expect(sanitizeDownloadFileName('   ...   ', 'fallback')).toBe('fallback');
    expect(sanitizeDownloadFileName('')).toBe('mindmap');
  });

  it('cleanupDanglingArrowLinks removes links pointing to missing nodes and preserves valid ones', () => {
    const childA = makeNode('A', 'Node A', {
      arrowLinks: [
        { destination: 'B', color: '#e11d48' },
        { destination: 'DELETED_ID', color: '#e11d48' },
      ],
    });
    const childB = makeNode('B', 'Node B', {
      arrowLinks: [{ destination: 'ROOT' }],
    });
    const root = makeNode('ROOT', 'Root', { children: [childA, childB] });

    expect(collectSubtreeIds(root)).toEqual(new Set(['ROOT', 'A', 'B']));
    expect(cleanupDanglingArrowLinks(root)).toBe(true);
    expect(childA.arrowLinks).toEqual([{ destination: 'B', color: '#e11d48' }]);
    expect(childB.arrowLinks).toEqual([{ destination: 'ROOT' }]);
    expect(cleanupDanglingArrowLinks(root)).toBe(false);
  });

  it('setSubtreePosition recursively updates position for node and all descendants', () => {
    const grandChild = makeNode('GC', 'GrandChild', { position: 'right' });
    const child = makeNode('C', 'Child', { position: 'right', children: [grandChild] });
    const branch = makeNode('B', 'Branch', { position: 'right', children: [child] });

    setSubtreePosition(branch, 'left');
    expect(branch.position).toBe('left');
    expect(child.position).toBe('left');
    expect(grandChild.position).toBe('left');
  });

  it('pruneTopLevelTargetNodes skips descendants of matched ancestors and respects excludeRoot', () => {
    const grandChild = makeNode('GC', 'GrandChild');
    const childA = makeNode('A', 'Child A', { children: [grandChild] });
    const childB = makeNode('B', 'Child B');
    const root = makeNode('ROOT', 'Root', { children: [childA, childB] });

    const pruned = pruneTopLevelTargetNodes(root, new Set(['A', 'GC', 'B']));
    expect(pruned.map(n => n.id)).toEqual(['A', 'B']);

    const excluded = pruneTopLevelTargetNodes(root, new Set(['ROOT', 'A']), { excludeRoot: true });
    expect(excluded.map(n => n.id)).toEqual(['A']);

    const included = pruneTopLevelTargetNodes(root, new Set(['ROOT', 'A']), { excludeRoot: false });
    expect(included.map(n => n.id)).toEqual(['ROOT']);
  });

  it('getNodePlainText and nodeMatchesKeyword match rich content & attributes without HTML tag false positives', () => {
    const richNode = makeNode('R1', '', {
      htmlContent: '<html><body><p>Hello <b>Rich &amp; Bold</b></p></body></html>',
      noteHtml: '<p><strong>Secret Note</strong> &amp; Details</p>',
      link: './sub/roadmap.mm#ID_99',
      attributes: [{ name: '優先度', value: '高' }],
    });

    expect(getNodePlainText(richNode)).toBe('Hello Rich & Bold');
    expect(nodeMatchesKeyword(richNode, 'rich & bold')).toBe(true);
    expect(nodeMatchesKeyword(richNode, 'secret note')).toBe(true);
    expect(nodeMatchesKeyword(richNode, 'roadmap.mm')).toBe(true);
    expect(nodeMatchesKeyword(richNode, '優先度')).toBe(true);
    expect(nodeMatchesKeyword(richNode, '高')).toBe(true);
    // Tag names in noteHtml should not match
    expect(nodeMatchesKeyword(richNode, 'strong')).toBe(false);
    expect(nodeMatchesKeyword(richNode, '<div>')).toBe(false);
  });

  it('cloneMindMap produces an independent deep copy', () => {
    const original: FreeMindMap = {
      version: '1.0.1',
      root: makeNode('ROOT', 'Original', { children: [makeNode('C1', 'Child')] }),
    };
    const cloned = cloneMindMap(original);
    cloned.root.children[0].text = 'Mutated';
    expect(original.root.children[0].text).toBe('Child');
  });

  it('getRootChildEffectiveSide and moveRootChildToSide handle direct root children safely', () => {
    const grandChild = makeNode('GC', 'GrandChild');
    const child0 = makeNode('C0', 'Child 0', { children: [grandChild] }); // implicit right (index 0)
    const child1 = makeNode('C1', 'Child 1'); // implicit left (index 1)
    const root = makeNode('ROOT', 'Root', { children: [child0, child1] });

    expect(getRootChildEffectiveSide(root, 0)).toBe('right');
    expect(getRootChildEffectiveSide(root, 1)).toBe('left');

    // Moving already-right child to right is a no-op
    expect(moveRootChildToSide(root, 'C0', 'right')).toBe(false);
    // Moving root or nested grandchild is a no-op
    expect(moveRootChildToSide(root, 'ROOT', 'left')).toBe(false);
    expect(moveRootChildToSide(root, 'GC', 'left')).toBe(false);

    // Moving implicit right child to left propagates to entire subtree
    expect(moveRootChildToSide(root, 'C0', 'left')).toBe(true);
    expect(child0.position).toBe('left');
    expect(grandChild.position).toBe('left');
    expect(getRootChildEffectiveSide(root, 0)).toBe('left');

    // Moving back to right updates subtree again
    expect(moveRootChildToSide(root, 'C0', 'right')).toBe(true);
    expect(child0.position).toBe('right');
    expect(grandChild.position).toBe('right');
  });
});
