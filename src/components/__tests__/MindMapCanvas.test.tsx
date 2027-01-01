import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FreeMindMap } from '../../types/freemind';
import { MindMapCanvas } from '../MindMapCanvas';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function createSampleMap(): FreeMindMap {
  return {
    version: '1.0.1',
    root: {
      id: 'ROOT',
      text: 'Root Topic',
      style: 'bubble',
      icons: [],
      attributes: [],
      arrowLinks: [],
      hooks: [],
      children: [
        {
          id: 'C1',
          text: 'Initial Child',
          position: 'right',
          style: 'fork',
          icons: [],
          attributes: [],
          arrowLinks: [],
          hooks: [],
          children: [
            {
              id: 'GC1',
              text: 'Grandchild',
              position: 'right',
              style: 'fork',
              icons: [],
              attributes: [],
              arrowLinks: [],
              hooks: [],
              children: [],
            },
          ],
        },
      ],
    },
  };
}

describe('MindMapCanvas', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
    vi.restoreAllMocks();
  });

  const renderCanvas = async (
    overrides: Partial<React.ComponentProps<typeof MindMapCanvas>> = {}
  ) => {
    if (!root) {
      root = createRoot(container);
    }
    const props: React.ComponentProps<typeof MindMapCanvas> = {
      map: createSampleMap(),
      selectedNodeId: 'C1',
      setSelectedNodeId: vi.fn(),
      editingNodeId: null,
      setEditingNodeId: vi.fn(),
      onCancelEditing: vi.fn(),
      onAddChild: vi.fn(),
      onAddSibling: vi.fn(),
      onDeleteNode: vi.fn(),
      onUpdateText: vi.fn(),
      onToggleFold: vi.fn(),
      onMoveNode: vi.fn(),
      onUndo: vi.fn(),
      onRedo: vi.fn(),
      zoomScale: 1,
      setZoomScale: vi.fn(),
      panOffset: { x: 400, y: 300 },
      setPanOffset: vi.fn(),
      onSetNodeSide: vi.fn(),
      ...overrides,
    };

    await act(async () => {
      root!.render(<MindMapCanvas {...props} />);
      await Promise.resolve();
    });
    return props;
  };

  it('commits inline text edit once on canvas background mousedown and ignores subsequent blur (#24)', async () => {
    const onUpdateText = vi.fn();
    const setEditingNodeId = vi.fn();
    const setSelectedNodeId = vi.fn();

    await renderCanvas({
      editingNodeId: 'C1',
      onUpdateText,
      setEditingNodeId,
      setSelectedNodeId,
    });

    const input = container.querySelector<HTMLInputElement>('input.node-text-input');
    expect(input).not.toBeNull();

    await act(async () => {
      const valueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      valueSetter?.call(input, 'Updated Child');
      input!.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const canvas = container.querySelector<HTMLDivElement>('.mindmap-canvas-container');
    expect(canvas).not.toBeNull();

    await act(async () => {
      canvas!.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
      input!.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
    });

    expect(onUpdateText).toHaveBeenCalledTimes(1);
    expect(onUpdateText).toHaveBeenCalledWith('C1', 'Updated Child');
    expect(setEditingNodeId).toHaveBeenCalledWith(null);
    expect(setSelectedNodeId).toHaveBeenCalledWith(null);
  });

  it('cancels inline edit on Escape without committing text (#24)', async () => {
    const onUpdateText = vi.fn();
    const onCancelEditing = vi.fn();

    await renderCanvas({
      editingNodeId: 'C1',
      onUpdateText,
      onCancelEditing,
    });

    const input = container.querySelector<HTMLInputElement>('input.node-text-input');
    expect(input).not.toBeNull();

    await act(async () => {
      input!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      input!.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
    });

    expect(onCancelEditing).toHaveBeenCalledTimes(1);
    expect(onUpdateText).not.toHaveBeenCalled();
  });

  it('calls onSetNodeSide on Alt+ArrowLeft / Alt+ArrowRight without falling through to selection navigation (#23)', async () => {
    const onSetNodeSide = vi.fn();
    const setSelectedNodeId = vi.fn();

    await renderCanvas({
      selectedNodeId: 'C1',
      onSetNodeSide,
      setSelectedNodeId,
    });

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true })
      );
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true })
      );
    });

    expect(onSetNodeSide).toHaveBeenNthCalledWith(1, 'C1', 'left');
    expect(onSetNodeSide).toHaveBeenNthCalledWith(2, 'C1', 'right');
    expect(setSelectedNodeId).not.toHaveBeenCalled();
  });

  it('does not call onSetNodeSide while in focus mode (#23)', async () => {
    const onSetNodeSide = vi.fn();
    const setSelectedNodeId = vi.fn();
    const map = createSampleMap();

    await renderCanvas({
      map,
      focusedRoot: map.root.children[0],
      isFocused: true,
      selectedNodeId: 'GC1',
      onSetNodeSide,
      setSelectedNodeId,
    });

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true })
      );
    });

    expect(onSetNodeSide).not.toHaveBeenCalled();
    expect(setSelectedNodeId).not.toHaveBeenCalled();
  });
});
