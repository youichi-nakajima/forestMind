import { describe, expect, it } from 'vitest';
import type { MapTab } from '../../hooks/useMindMap';
import type { FreeMindMap, FreeMindNode } from '../../types/freemind';
import type { ActiveForestFolderData } from '../../types/workspace';
import {
  addDaysToLocalDate,
  applyTaskPatchToNode,
  EMPTY_FOREST_TASK_FILTER,
  extractForestTasks,
  filterAndSortForestTasks,
  formatDueDateRelativeLabel,
  formatLocalDateYmd,
  getDueDateDayDiff,
  getDueDateUrgency,
  parseDueDateYmd,
  summarizeForestTasks,
} from '../forestTasks';

function makeNode(
  id: string,
  text: string,
  extras: Partial<FreeMindNode> = {}
): FreeMindNode {
  return {
    id,
    text,
    icons: [],
    attributes: [],
    arrowLinks: [],
    hooks: [],
    children: [],
    ...extras,
  };
}

function makeMap(root: FreeMindNode): FreeMindMap {
  return {
    version: '1.0.1',
    root,
  };
}

describe('forestTasks utilities', () => {
  const today = new Date(2026, 11, 18, 20, 0, 0); // 2026-12-18 local time

  it('formats and validates local calendar dates without UTC drift', () => {
    const earlyMorning = new Date(2026, 11, 18, 0, 15, 0);
    expect(formatLocalDateYmd(earlyMorning)).toBe('2026-12-18');
    expect(addDaysToLocalDate(earlyMorning, 1)).toBe('2026-12-19');
    expect(addDaysToLocalDate(earlyMorning, -2)).toBe('2026-12-16');

    expect(parseDueDateYmd('2026/12/5')).toEqual({
      year: 2026,
      month: 12,
      day: 5,
      normalized: '2026-12-05',
    });
    expect(parseDueDateYmd('2026-02-30')).toBeNull();
    expect(parseDueDateYmd('not-a-date')).toBeNull();

    expect(getDueDateDayDiff('2026-12-16', today)).toBe(-2);
    expect(getDueDateDayDiff('2026-12-18', today)).toBe(0);
    expect(getDueDateDayDiff('2026-12-22', today)).toBe(4);
  });

  it('classifies due date urgency and produces Japanese relative labels', () => {
    expect(getDueDateUrgency('2026-12-16', false, today)).toBe('overdue');
    expect(getDueDateUrgency('2026-12-18', false, today)).toBe('today');
    expect(getDueDateUrgency('2026-12-20', false, today)).toBe('soon');
    expect(getDueDateUrgency('2026-12-30', false, today)).toBe('upcoming');
    expect(getDueDateUrgency('2026-12-16', true, today)).toBe('completed');
    expect(getDueDateUrgency(undefined, false, today)).toBe('none');

    expect(formatDueDateRelativeLabel('2026-12-16', false, today)).toBe('2026-12-16 (2日超過)');
    expect(formatDueDateRelativeLabel('2026-12-18', false, today)).toBe('2026-12-18 (今日)');
    expect(formatDueDateRelativeLabel('2026-12-19', false, today)).toBe('2026-12-19 (明日)');
    expect(formatDueDateRelativeLabel('2026-12-22', false, today)).toBe('2026-12-22 (あと4日)');
    expect(formatDueDateRelativeLabel('2026-12-16', true, today)).toBe('2026-12-16');
  });

  it('extracts attribute tasks, deduplicates open tabs vs folder files, and excludes icon-only nodes', () => {
    const openMap = makeMap(
      makeNode('R_OPEN', 'Open Project', {
        children: [
          makeNode('T1', 'Active Tab Task', {
            attributes: [
              { name: 'ステータス', value: '進行中' },
              { name: '優先度', value: '高' },
              { name: '期限', value: '2026-12-18' },
            ],
            icons: [{ builtin: 'launch' }],
            noteHtml: '<p>詳細メモ</p>',
          }),
          makeNode('ICON_ONLY', 'Icon Only Node', {
            icons: [{ builtin: 'flag' }, { builtin: 'button_ok' }],
          }),
        ],
      })
    );

    const staleDiskMapForOpenFile = makeMap(
      makeNode('R_DISK_DUP', 'Stale Disk Copy', {
        children: [
          makeNode('T_STALE', 'Should Be Deduplicated', {
            attributes: [{ name: 'ステータス', value: '未着手' }],
          }),
        ],
      })
    );

    const folderOnlyMap = makeMap(
      makeNode('R_FOLDER', 'Folder Roadmap', {
        children: [
          makeNode('T2', 'Folder Task Overdue', {
            attributes: [
              { name: '優先度', value: '中' },
              { name: '期限', value: '2026-12-16' },
            ],
          }),
          makeNode('T3', 'Folder Done Task', {
            attributes: [{ name: 'ステータス', value: '完了' }],
          }),
        ],
      })
    );

    const tabs: MapTab[] = [
      {
        id: 'tab_1',
        title: 'Open Project',
        filePath: 'C:\\forest\\open.mm',
        map: openMap,
        past: [],
        future: [],
        selectedNodeId: 'R_OPEN',
      },
    ];

    const folder: ActiveForestFolderData = {
      folderPath: 'C:\\forest',
      name: 'forest',
      scannedAt: 1000,
      files: [
        {
          filePath: 'c:/forest/open.mm',
          fileName: 'open.mm',
          relativePath: '.',
          xmlContent: '',
          map: staleDiskMapForOpenFile,
          fileSize: 100,
        },
        {
          filePath: 'C:\\forest\\sub\\roadmap.mm',
          fileName: 'roadmap.mm',
          relativePath: 'sub',
          xmlContent: '',
          map: folderOnlyMap,
          fileSize: 100,
          modifiedTimeMs: 5000,
        },
      ],
    };

    const tasks = extractForestTasks(tabs, folder, today);
    expect(tasks.map(t => t.nodeId)).toEqual(['T1', 'T2', 'T3']);

    const t1 = tasks[0];
    expect(t1.source).toBe('tab');
    expect(t1.tabId).toBe('tab_1');
    expect(t1.boardColumn).toBe('進行中');
    expect(t1.dueUrgency).toBe('today');
    expect(t1.hasNote).toBe(true);
    expect(t1.path).toBe('Open Project');

    const t2 = tasks[1];
    expect(t2.source).toBe('folder');
    expect(t2.boardColumn).toBe('未着手');
    expect(t2.dueUrgency).toBe('overdue');
    expect(t2.modifiedAt).toBe(5000);

    const summary = summarizeForestTasks(tasks);
    expect(summary).toEqual({
      total: 3,
      incomplete: 2,
      todo: 1,
      inProgress: 1,
      waiting: 0,
      completed: 1,
      highPriorityIncomplete: 1,
      overdueIncomplete: 1,
      dueTodayIncomplete: 1,
    });
  });

  it('filters and sorts tasks cleanly across criteria', () => {
    const map = makeMap(
      makeNode('R', 'Roadmap', {
        children: [
          makeNode('A', 'Overdue Medium', {
            modified: 100,
            attributes: [
              { name: 'ステータス', value: '未着手' },
              { name: '優先度', value: '中' },
              { name: '期限', value: '2026-12-16' },
            ],
          }),
          makeNode('B', 'Today High', {
            modified: 300,
            attributes: [
              { name: 'ステータス', value: '進行中' },
              { name: '優先度', value: '高' },
              { name: '期限', value: '2026-12-18' },
            ],
          }),
          makeNode('C', 'Done Earlier', {
            modified: 500,
            attributes: [
              { name: 'ステータス', value: '完了' },
              { name: '期限', value: '2026-12-10' },
            ],
          }),
          makeNode('D', 'No Due High', {
            modified: 200,
            attributes: [
              { name: 'ステータス', value: '確認待ち' },
              { name: '優先度', value: '高' },
            ],
          }),
        ],
      })
    );

    const tabs: MapTab[] = [
      {
        id: 't1',
        title: 'Roadmap',
        map,
        past: [],
        future: [],
        selectedNodeId: 'R',
      },
    ];

    const tasks = extractForestTasks(tabs, null, today);

    // Default dueDate sort: incomplete earliest first (A, B), undated (D), completed last (C)
    expect(
      filterAndSortForestTasks(tasks, EMPTY_FOREST_TASK_FILTER, today).map(t => t.nodeId)
    ).toEqual(['A', 'B', 'D', 'C']);

    // Priority sort: High before Medium; within High earliest due date first (B before D)
    expect(
      filterAndSortForestTasks(
        tasks,
        { ...EMPTY_FOREST_TASK_FILTER, sortBy: 'priority', incompleteOnly: true },
        today
      ).map(t => t.nodeId)
    ).toEqual(['B', 'D', 'A']);

    // Overdue filter excludes completed C
    expect(
      filterAndSortForestTasks(
        tasks,
        { ...EMPTY_FOREST_TASK_FILTER, dueFilter: 'overdue' },
        today
      ).map(t => t.nodeId)
    ).toEqual(['A']);

    // Modified filter
    expect(
      filterAndSortForestTasks(
        tasks,
        { ...EMPTY_FOREST_TASK_FILTER, sortBy: 'modified' },
        today
      ).map(t => t.nodeId)
    ).toEqual(['C', 'B', 'D', 'A']);
  });

  it('mutates task attributes and syncs button_ok icon via applyTaskPatchToNode', () => {
    const node = makeNode('n1', 'Write Spec', {
      attributes: [{ name: 'ステータス', value: '未着手' }],
    });

    // Toggle complete -> status becomes 完了 & button_ok icon added
    expect(applyTaskPatchToNode(node, { toggleComplete: true })).toBe(true);
    expect(node.attributes).toEqual([{ name: 'ステータス', value: '完了' }]);
    expect(node.icons).toEqual([{ builtin: 'button_ok' }]);

    // Set priority & dueDate
    expect(applyTaskPatchToNode(node, { priority: '高', dueDate: '2026-12-25' })).toBe(true);
    expect(node.attributes).toEqual([
      { name: 'ステータス', value: '完了' },
      { name: '優先度', value: '高' },
      { name: '期限', value: '2026-12-25' },
    ]);

    // Toggle complete back -> status becomes 未着手 & button_ok icon removed
    expect(applyTaskPatchToNode(node, { toggleComplete: true })).toBe(true);
    expect(node.attributes.find(a => a.name === 'ステータス')?.value).toBe('未着手');
    expect(node.icons).toEqual([]);

    // Clear priority & dueDate
    expect(applyTaskPatchToNode(node, { priority: null, dueDate: null })).toBe(true);
    expect(node.attributes).toEqual([{ name: 'ステータス', value: '未着手' }]);
  });

  it('extracts and patches English-tagged tasks while following Option A locale preservation', () => {
    const today = new Date(2026, 11, 18);
    const enNode = makeNode('en1', 'Ship v3', {
      attributes: [
        { name: 'Status', value: 'In Progress' },
        { name: 'Priority', value: 'High' },
        { name: 'Due', value: '2026-12-20' },
      ],
    });
    const jaNode = makeNode('ja1', '仕様作成', {
      attributes: [{ name: 'ステータス', value: '未着手' }],
    });
    const newNode = makeNode('new1', 'New Task');

    const extracted = extractForestTasks(
      [
        {
          id: 'tab_bi',
          title: 'Bilingual',
          map: { version: '1.0.1', root: makeNode('root', 'Root', { children: [enNode, jaNode] }) },
          past: [],
          future: [],
          selectedNodeId: 'root',
        },
      ],
      null,
      today
    );

    expect(extracted).toHaveLength(2);
    const enTask = extracted.find(t => t.nodeId === 'en1')!;
    expect(enTask.status).toBe('進行中');
    expect(enTask.boardColumn).toBe('進行中');
    expect(enTask.priority).toBe('高');
    expect(enTask.dueDate).toBe('2026-12-20');

    // Patching an English node in JA mode preserves English keys/values
    expect(applyTaskPatchToNode(enNode, { status: '完了', priority: '低' }, 'ja')).toBe(true);
    expect(enNode.attributes).toEqual([
      { name: 'Status', value: 'Done' },
      { name: 'Priority', value: 'Low' },
      { name: 'Due', value: '2026-12-20' },
    ]);

    // Patching a Japanese node in EN mode preserves existing Japanese key/value and writes new attr in EN
    expect(applyTaskPatchToNode(jaNode, { status: '進行中', priority: '中' }, 'en')).toBe(true);
    expect(jaNode.attributes).toEqual([
      { name: 'ステータス', value: '進行中' },
      { name: 'Priority', value: 'Medium' },
    ]);

    // Adding brand-new task attrs in EN mode writes English keys/values
    expect(applyTaskPatchToNode(newNode, { status: '未着手', dueDate: '2026-12-25' }, 'en')).toBe(
      true
    );
    expect(newNode.attributes).toEqual([
      { name: 'Status', value: 'Todo' },
      { name: 'Due', value: '2026-12-25' },
    ]);

    // English relative due date hints
    expect(formatDueDateRelativeLabel('2026-12-16', false, today, 'en')).toBe(
      '2026-12-16 (2d overdue)'
    );
    expect(formatDueDateRelativeLabel('2026-12-18', false, today, 'en')).toBe(
      '2026-12-18 (Today)'
    );
    expect(formatDueDateRelativeLabel('2026-12-19', false, today, 'en')).toBe(
      '2026-12-19 (Tomorrow)'
    );
    expect(formatDueDateRelativeLabel('2026-12-22', false, today, 'en')).toBe(
      '2026-12-22 (in 4d)'
    );
  });

  it('extracts tasks across multiple forest folders and deduplicates tab/folder overlaps', () => {
    const today = new Date(2026, 11, 18);
    const tabMap: FreeMindMap = {
      version: '1.0.1',
      root: makeNode('root_tab', 'Open Map', {
        children: [
          makeNode('t_shared', 'Tab Version Task', {
            attributes: [{ name: 'ステータス', value: '進行中' }],
          }),
        ],
      }),
    };
    const diskDupMap: FreeMindMap = {
      version: '1.0.1',
      root: makeNode('root_tab', 'Open Map', {
        children: [
          makeNode('t_shared', 'Stale Disk Task', {
            attributes: [{ name: 'ステータス', value: '未着手' }],
          }),
        ],
      }),
    };
    const folder1OnlyMap: FreeMindMap = {
      version: '1.0.1',
      root: makeNode('root_f1', 'Folder1 Map', {
        children: [
          makeNode('f1_task', 'Folder1 Task', {
            attributes: [{ name: 'ステータス', value: '未着手' }],
          }),
        ],
      }),
    };
    const folder2OnlyMap: FreeMindMap = {
      version: '1.0.1',
      root: makeNode('root_f2', 'Folder2 Map', {
        children: [
          makeNode('f2_task', 'Folder2 Task', {
            attributes: [{ name: 'ステータス', value: '確認待ち' }],
          }),
        ],
      }),
    };

    const tasks = extractForestTasks(
      [
        {
          id: 'tab_open',
          title: 'Open Map',
          filePath: 'C:\\forestA\\shared.mm',
          map: tabMap,
          past: [],
          future: [],
          selectedNodeId: 'root_tab',
        },
      ],
      [
        {
          folderPath: 'C:\\forestA',
          name: 'forestA',
          scannedAt: 100,
          files: [
            {
              filePath: 'C:\\forestA\\shared.mm',
              fileName: 'shared.mm',
              relativePath: '.',
              map: diskDupMap,
              fileSize: 100,
            },
            {
              filePath: 'C:\\forestA\\nested\\one.mm',
              fileName: 'one.mm',
              relativePath: 'nested',
              map: folder1OnlyMap,
              fileSize: 100,
            },
          ],
        },
        {
          folderPath: 'C:\\forestA\\nested',
          name: 'nested',
          scannedAt: 200,
          files: [
            {
              // Overlapping file across nested registered forest folders
              filePath: 'c:\\foresta\\nested\\one.mm',
              fileName: 'one.mm',
              relativePath: '.',
              map: folder1OnlyMap,
              fileSize: 100,
            },
            {
              filePath: 'C:\\forestA\\nested\\two.mm',
              fileName: 'two.mm',
              relativePath: '.',
              map: folder2OnlyMap,
              fileSize: 100,
            },
          ],
        },
      ],
      today
    );

    expect(tasks.map(t => t.nodeText)).toEqual([
      'Tab Version Task',
      'Folder1 Task',
      'Folder2 Task',
    ]);
    expect(tasks[0].source).toBe('tab');
    expect(tasks[1].source).toBe('folder');
    expect(tasks[2].source).toBe('folder');
  });
});
