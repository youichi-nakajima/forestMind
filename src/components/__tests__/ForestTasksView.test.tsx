import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapTab } from '../../hooks/useMindMap';
import type { FreeMindMap } from '../../types/freemind';
import { formatLocalDateYmd } from '../../utils/forestTasks';
import { ForestTasksView } from '../ForestTasksView';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeTaskMap(): FreeMindMap {
  const todayStr = formatLocalDateYmd(new Date());
  return {
    version: '1.0.1',
    root: {
      id: 'ROOT_1',
      text: 'Alpha Project',
      icons: [],
      attributes: [],
      arrowLinks: [],
      hooks: [],
      children: [
        {
          id: 'TASK_TODO',
          text: 'Prepare Release Notes',
          icons: [],
          attributes: [
            { name: 'ステータス', value: '未着手' },
            { name: '優先度', value: '高' },
            { name: '期限', value: todayStr },
          ],
          arrowLinks: [],
          hooks: [],
          children: [],
        },
        {
          id: 'TASK_DONE',
          text: 'Verify Build',
          icons: [{ builtin: 'button_ok' }],
          attributes: [{ name: 'ステータス', value: '完了' }],
          arrowLinks: [],
          hooks: [],
          children: [],
        },
      ],
    },
  };
}

describe('ForestTasksView', () => {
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

  const baseTabs: MapTab[] = [
    {
      id: 'tab_alpha',
      title: 'Alpha Project',
      map: makeTaskMap(),
      past: [],
      future: [],
      selectedNodeId: 'ROOT_1',
    },
  ];

  it('renders summary counts, filters via summary pills, and handles list inline updates', async () => {
    const onOpenTask = vi.fn();
    const onUpdateTask = vi.fn().mockResolvedValue(true);

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <ForestTasksView
          tabs={baseTabs}
          onOpenTask={onOpenTask}
          onUpdateTask={onUpdateTask}
        />
      );
    });

    // Summary pills show expected counts
    const incompletePill = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.forest-summary-pill')
    ).find(el => el.textContent?.includes('未完了'));
    expect(incompletePill?.textContent).toContain('1');

    expect(container.querySelectorAll('.forest-task-row')).toHaveLength(2);

    // Click incomplete pill to hide completed tasks
    await act(async () => {
      incompletePill?.click();
    });
    expect(container.querySelectorAll('.forest-task-row')).toHaveLength(1);
    expect(container.textContent).toContain('Prepare Release Notes');

    // Toggle completion checkbox
    const checkBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Prepare Release Notes を完了にする"]'
    );
    await act(async () => {
      checkBtn?.click();
    });
    expect(onUpdateTask).toHaveBeenCalledWith(
      expect.objectContaining({ nodeId: 'TASK_TODO', tabId: 'tab_alpha' }),
      { toggleComplete: true }
    );

    // Change inline status select
    const statusSelect = container.querySelector<HTMLSelectElement>(
      'select[aria-label="Prepare Release Notes のステータス"]'
    );
    await act(async () => {
      if (statusSelect) {
        statusSelect.value = '進行中';
        statusSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    expect(onUpdateTask).toHaveBeenCalledWith(
      expect.objectContaining({ nodeId: 'TASK_TODO' }),
      { status: '進行中' }
    );

    // Change inline priority select
    const prioritySelect = container.querySelector<HTMLSelectElement>(
      'select[aria-label="Prepare Release Notes の優先度"]'
    );
    await act(async () => {
      if (prioritySelect) {
        prioritySelect.value = '中';
        prioritySelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    expect(onUpdateTask).toHaveBeenCalledWith(
      expect.objectContaining({ nodeId: 'TASK_TODO' }),
      { priority: '中' }
    );

    // Change inline due date input
    const dueInput = container.querySelector<HTMLInputElement>(
      'input[aria-label="Prepare Release Notes の期限"]'
    );
    await act(async () => {
      if (dueInput) {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        setter?.call(dueInput, '2026-12-30');
        dueInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    expect(onUpdateTask).toHaveBeenCalledWith(
      expect.objectContaining({ nodeId: 'TASK_TODO' }),
      { dueDate: '2026-12-30' }
    );

    // Click jump button
    const openBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Prepare Release Notes をマップで開く"]'
    );
    await act(async () => {
      openBtn?.click();
    });
    expect(onOpenTask).toHaveBeenCalledWith(
      expect.objectContaining({ nodeId: 'TASK_TODO', tabId: 'tab_alpha' })
    );
  });

  it('switches to 4-column board view and updates task status on drag-and-drop', async () => {
    const onUpdateTask = vi.fn().mockResolvedValue(true);

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <ForestTasksView
          tabs={baseTabs}
          onOpenTask={vi.fn()}
          onUpdateTask={onUpdateTask}
        />
      );
    });

    const boardBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.forest-tasks-mode-btn')
    ).find(b => b.textContent?.includes('ボード表示'));

    await act(async () => {
      boardBtn?.click();
    });

    const columns = container.querySelectorAll('.forest-kanban-col');
    expect(columns).toHaveLength(4);

    const todoCard = container
      .querySelector('.forest-kanban-col[data-status-column="未着手"]')
      ?.querySelector('.forest-kanban-card');
    const inProgressCol = container.querySelector<HTMLDivElement>(
      '.forest-kanban-col[data-status-column="進行中"]'
    );
    expect(todoCard).not.toBeNull();
    expect(inProgressCol).not.toBeNull();

    const dataTransfer = {
      data: {} as Record<string, string>,
      effectAllowed: 'move',
      setData(type: string, val: string) {
        this.data[type] = val;
      },
      getData(type: string) {
        return this.data[type] || '';
      },
    };

    await act(async () => {
      const dragStartEvent = new Event('dragstart', { bubbles: true, cancelable: true });
      Object.defineProperty(dragStartEvent, 'dataTransfer', { value: dataTransfer });
      todoCard?.dispatchEvent(dragStartEvent);
    });

    await act(async () => {
      const dragOverEvent = new Event('dragover', { bubbles: true, cancelable: true });
      inProgressCol?.dispatchEvent(dragOverEvent);
      const dropEvent = new Event('drop', { bubbles: true, cancelable: true });
      Object.defineProperty(dropEvent, 'dataTransfer', { value: dataTransfer });
      inProgressCol?.dispatchEvent(dropEvent);
    });

    expect(onUpdateTask).toHaveBeenCalledWith(
      expect.objectContaining({ nodeId: 'TASK_TODO' }),
      { status: '進行中' }
    );
  });

  it('auto-aggregates scannedForestFolders when activeForestFolder is null and switches scope', async () => {
    const folderAMap: FreeMindMap = {
      version: '1.0.1',
      root: {
        id: 'FA_ROOT',
        text: 'Folder A Map',
        icons: [],
        attributes: [],
        arrowLinks: [],
        hooks: [],
        children: [
          {
            id: 'FA_TASK',
            text: 'Folder A Task',
            icons: [],
            attributes: [{ name: 'ステータス', value: '未着手' }],
            arrowLinks: [],
            hooks: [],
            children: [],
          },
        ],
      },
    };
    const folderBMap: FreeMindMap = {
      version: '1.0.1',
      root: {
        id: 'FB_ROOT',
        text: 'Folder B Map',
        icons: [],
        attributes: [],
        arrowLinks: [],
        hooks: [],
        children: [
          {
            id: 'FB_TASK',
            text: 'Folder B Task',
            icons: [],
            attributes: [{ name: 'ステータス', value: '進行中' }],
            arrowLinks: [],
            hooks: [],
            children: [],
          },
        ],
      },
    };

    const onSelectForestFolder = vi.fn();
    const onClearActiveForestFolder = vi.fn();
    const onRescanAllForestFolders = vi.fn();

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <ForestTasksView
          tabs={baseTabs}
          activeForestFolder={null}
          forestFolders={[
            { folderPath: 'C:\\forestA', name: 'forestA', addedAt: 1 },
            { folderPath: 'C:\\forestB', name: 'forestB', addedAt: 2 },
          ]}
          scannedForestFolders={[
            {
              folderPath: 'C:\\forestA',
              name: 'forestA',
              scannedAt: 10,
              source: 'forest-folder',
              files: [
                {
                  filePath: 'C:\\forestA\\a.mm',
                  fileName: 'a.mm',
                  relativePath: '.',
                  map: folderAMap,
                  fileSize: 50,
                },
              ],
            },
            {
              folderPath: 'C:\\forestB',
              name: 'forestB',
              scannedAt: 20,
              source: 'forest-folder',
              files: [
                {
                  filePath: 'C:\\forestB\\b.mm',
                  fileName: 'b.mm',
                  relativePath: '.',
                  map: folderBMap,
                  fileSize: 50,
                },
              ],
            },
          ]}
          onSelectForestFolder={onSelectForestFolder}
          onClearActiveForestFolder={onClearActiveForestFolder}
          onRescanAllForestFolders={onRescanAllForestFolders}
          onOpenTask={vi.fn()}
        />
      );
    });

    // All tabs + both scanned folders visible by default
    expect(container.querySelectorAll('.forest-task-row')).toHaveLength(4);
    expect(container.textContent).toContain('Folder A Task');
    expect(container.textContent).toContain('Folder B Task');

    const rescanBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="森フォルダを再スキャン"]'
    );
    expect(rescanBtn).not.toBeNull();
    await act(async () => {
      rescanBtn?.click();
    });
    expect(onRescanAllForestFolders).toHaveBeenCalledTimes(1);

    const folderSelect = container.querySelector<HTMLSelectElement>(
      'select[aria-label="森フォルダを選択"]'
    );
    expect(folderSelect?.value).toBe('__all__');

    // Switch to a single registered folder
    await act(async () => {
      if (folderSelect) {
        folderSelect.value = 'C:\\forestA';
        folderSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    expect(onSelectForestFolder).toHaveBeenCalledWith('C:\\forestA');

    // Switch to open tabs only
    await act(async () => {
      if (folderSelect) {
        folderSelect.value = '__tabs_only__';
        folderSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    expect(container.querySelectorAll('.forest-task-row')).toHaveLength(2);
    expect(container.textContent).not.toContain('Folder A Task');
    expect(container.textContent).not.toContain('Folder B Task');

    // Switch back to all folders
    await act(async () => {
      if (folderSelect) {
        folderSelect.value = '__all__';
        folderSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    expect(onClearActiveForestFolder).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll('.forest-task-row')).toHaveLength(4);
  });

  it('shows scanning state instead of empty state when scanning with zero loaded tasks', async () => {
    const emptyTabs: MapTab[] = [
      {
        id: 'tab_empty',
        title: 'Empty',
        map: {
          version: '1.0.1',
          root: {
            id: 'EMPTY_ROOT',
            text: 'Empty',
            icons: [],
            attributes: [],
            arrowLinks: [],
            hooks: [],
            children: [],
          },
        },
        past: [],
        future: [],
        selectedNodeId: 'EMPTY_ROOT',
      },
    ];

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <ForestTasksView
          tabs={emptyTabs}
          isScanningAllForestFolders={true}
          onOpenTask={vi.fn()}
        />
      );
    });

    expect(container.textContent).toContain('森フォルダを読み込み中...');
    expect(container.textContent).not.toContain('集計対象のタスクがまだありません');
  });
});
