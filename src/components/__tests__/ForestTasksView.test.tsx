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
});
