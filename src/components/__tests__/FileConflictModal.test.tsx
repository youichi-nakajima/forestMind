import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FileConflictModal, type FileConflictState } from '../FileConflictModal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SAMPLE_CONFLICT: FileConflictState = {
  tabId: 'tab_1',
  tabTitle: 'Project Plan',
  filePath: 'C:\\maps\\project.mm',
  diskContent: '<map version="1.0.1"><node ID="ID_1" TEXT="External"/></map>',
  diskContentHash: 'abc123',
  diskModifiedTimeMs: Date.UTC(2027, 0, 1, 8, 0, 0),
};

describe('FileConflictModal', () => {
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

  const renderModal = async (
    props: Partial<React.ComponentProps<typeof FileConflictModal>> = {}
  ) => {
    if (!root) {
      root = createRoot(container);
    }
    const merged: React.ComponentProps<typeof FileConflictModal> = {
      conflict: SAMPLE_CONFLICT,
      onReloadFromDisk: vi.fn(),
      onOverwriteLocal: vi.fn(),
      onSaveAsNew: vi.fn(),
      onClose: vi.fn(),
      ...props,
    };
    await act(async () => {
      root!.render(<FileConflictModal {...merged} />);
      await Promise.resolve();
    });
    return merged;
  };

  it('renders nothing when conflict is null', async () => {
    await renderModal({ conflict: null });
    expect(container.querySelector('.conflict-modal-dialog')).toBeNull();
  });

  it('invokes reload, save-as, overwrite, and close handlers', async () => {
    const onReloadFromDisk = vi.fn();
    const onSaveAsNew = vi.fn();
    const onOverwriteLocal = vi.fn();
    const onClose = vi.fn();

    await renderModal({ onReloadFromDisk, onSaveAsNew, onOverwriteLocal, onClose });

    expect(container.textContent).toContain('Project Plan');
    expect(container.textContent).toContain('C:\\maps\\project.mm');

    const buttons = Array.from(
      container.querySelectorAll<HTMLButtonElement>('button.conflict-action-btn')
    );
    expect(buttons).toHaveLength(3);

    await act(async () => {
      buttons[0].click();
      buttons[1].click();
      buttons[2].click();
    });

    expect(onReloadFromDisk).toHaveBeenCalledTimes(1);
    expect(onSaveAsNew).toHaveBeenCalledTimes(1);
    expect(onOverwriteLocal).toHaveBeenCalledTimes(1);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
