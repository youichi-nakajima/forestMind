import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapTab } from '../../hooks/useMindMap';
import type { FreeMindMap } from '../../types/freemind';
import { ForestOverview } from '../ForestOverview';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeMap(rootId: string, rootText: string, childText: string): FreeMindMap {
  return {
    version: '1.0.1',
    root: {
      id: rootId,
      text: rootText,
      icons: [],
      attributes: [],
      arrowLinks: [],
      hooks: [],
      children: [
        {
          id: `${rootId}_c1`,
          text: childText,
          icons: [],
          attributes: [],
          arrowLinks: [],
          hooks: [],
          children: [],
        },
      ],
    },
  };
}

describe('ForestOverview', () => {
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

  it('renders forest folders & recent files, lists folder maps, and deduplicates cross-map search', async () => {
    const openMap = makeMap('ID_OPEN', 'Open Project', 'Shared Keyword Alpha');
    const folderOnlyMap = makeMap('ID_DISK', 'Archived Roadmap', 'Shared Keyword Beta');

    const tabs: MapTab[] = [
      {
        id: 'tab_1',
        title: 'Open Project',
        filePath: 'C:\\forest\\open.mm',
        map: openMap,
        past: [],
        future: [],
        selectedNodeId: 'ID_OPEN',
      },
    ];

    const onSelectForestFolder = vi.fn();
    const onOpenRecentFile = vi.fn();
    const onOpenScannedMap = vi.fn();
    const onCloseOverview = vi.fn();

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <ForestOverview
          tabs={tabs}
          activeTabId="tab_1"
          onSelectTabAndNode={vi.fn()}
          onNewTab={vi.fn()}
          onCloseOverview={onCloseOverview}
          recentFiles={[
            {
              filePath: 'C:\\forest\\recent.mm',
              fileName: 'recent.mm',
              lastOpenedAt: 100,
            },
          ]}
          forestFolders={[
            {
              folderPath: 'C:\\forest',
              name: 'forest',
              addedAt: 50,
            },
          ]}
          activeForestFolder={{
            folderPath: 'C:\\forest',
            name: 'forest',
            scannedAt: 200,
            files: [
              {
                filePath: 'C:\\forest\\open.mm',
                fileName: 'open.mm',
                relativePath: '.',
                map: openMap,
                fileSize: 100,
              },
              {
                filePath: 'C:\\forest\\roadmap.mm',
                fileName: 'roadmap.mm',
                relativePath: 'sub',
                map: folderOnlyMap,
                fileSize: 120,
              },
            ],
          }}
          onPickAndAddForestFolder={vi.fn()}
          onSelectForestFolder={onSelectForestFolder}
          onOpenRecentFile={onOpenRecentFile}
          onOpenScannedMap={onOpenScannedMap}
        />
      );
    });

    const folderBtn = container.querySelector<HTMLButtonElement>('button.forest-folder-chip-main');
    expect(folderBtn?.textContent).toContain('forest');
    await act(async () => {
      folderBtn?.click();
    });
    expect(onSelectForestFolder).toHaveBeenCalledWith('C:\\forest');

    const recentBtn = container.querySelector<HTMLButtonElement>('button.forest-recent-chip-main');
    expect(recentBtn?.textContent).toContain('recent.mm');
    await act(async () => {
      recentBtn?.click();
    });
    expect(onOpenRecentFile).toHaveBeenCalledWith('C:\\forest\\recent.mm');

    expect(container.textContent).toContain('📁 forest 内のマップ');
    expect(container.textContent).toContain('Archived Roadmap');
    expect(container.textContent).toContain('開いています');

    const searchInput = container.querySelector<HTMLInputElement>('input.forest-search-input')!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, 'Shared Keyword');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      searchInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // Open tab appears once + folder-only file appears once = 2 (no duplicate for open.mm)
    const resultCards = container.querySelectorAll('.search-result-card');
    expect(resultCards).toHaveLength(2);

    await act(async () => {
      (resultCards[1] as HTMLElement).click();
    });
    expect(onOpenScannedMap).toHaveBeenCalledWith(
      folderOnlyMap,
      'Archived Roadmap',
      'ID_DISK_c1',
      'C:\\forest\\roadmap.mm'
    );
    expect(onCloseOverview).toHaveBeenCalled();
  });

  it('switches to Forest Knowledge Graph view, toggles season colors, inspects links, and opens selected map', async () => {
    const map1 = makeMap('ID_M1', 'Hub Map', 'Topic 1');
    map1.root.children[0].link = 'forest://tab_2';
    const map2 = makeMap('ID_M2', 'Target Map', 'Topic 2');
    const onSelectTabAndNode = vi.fn();
    const onCloseOverview = vi.fn();

    const tabs: MapTab[] = [
      {
        id: 'tab_1',
        title: 'Hub Map',
        map: map1,
        past: [],
        future: [],
        selectedNodeId: 'ID_M1',
      },
      {
        id: 'tab_2',
        title: 'Target Map',
        map: map2,
        past: [],
        future: [],
        selectedNodeId: 'ID_M2',
      },
    ];

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <ForestOverview
          tabs={tabs}
          activeTabId="tab_1"
          onSelectTabAndNode={onSelectTabAndNode}
          onNewTab={vi.fn()}
          onCloseOverview={onCloseOverview}
        />
      );
    });

    const graphToggle = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.forest-view-toggle-btn')
    ).find(btn => btn.textContent?.includes('俯瞰表示'));
    expect(graphToggle).toBeTruthy();

    await act(async () => {
      graphToggle?.click();
    });

    expect(container.querySelector('svg[aria-label="森林俯瞰表示"]')).not.toBeNull();
    expect(container.querySelector('.forest-graph-inspector')?.textContent).toContain('Hub Map');
    expect(container.querySelector('.forest-graph-inspector')?.textContent).toContain('Target Map');

    const seasonBtn = container.querySelector<HTMLButtonElement>('.forest-season-toggle-btn');
    expect(seasonBtn?.textContent).toContain('ON');
    await act(async () => {
      seasonBtn?.click();
    });
    expect(seasonBtn?.textContent).toContain('OFF');

    const openBtn = container.querySelector<HTMLButtonElement>('.inspector-open-btn');
    await act(async () => {
      openBtn?.click();
    });
    expect(onSelectTabAndNode).toHaveBeenCalledWith('tab_1', 'ID_M1');
    expect(onCloseOverview).toHaveBeenCalledTimes(1);

    // Toggle inspector panel closed & open, and test Fullscreen toggle + Escape exit
    const inspectorBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="詳細パネルを閉じる"]'
    );
    expect(inspectorBtn).not.toBeNull();
    await act(async () => {
      inspectorBtn?.click();
    });
    expect(container.querySelector('.forest-graph-inspector')).toBeNull();

    const fullscreenBtn = container.querySelector<HTMLButtonElement>('.forest-fullscreen-btn');
    expect(fullscreenBtn?.getAttribute('aria-pressed')).toBe('false');
    await act(async () => {
      fullscreenBtn?.click();
    });
    expect(container.querySelector('.forest-graph-shell.is-fullscreen')).not.toBeNull();
    expect(fullscreenBtn?.getAttribute('aria-pressed')).toBe('true');

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(container.querySelector('.forest-graph-shell.is-fullscreen')).toBeNull();

    // Direct entry into graph view via controlled viewMode prop; unrelated map stays undimmed when not hovered,
    // and scope toggle ("関連のみ") filters to Option A connected component + folder clear pill works.
    const unlinkedMap = makeMap('ID_M3', 'Standalone Map', 'Topic 3');
    const onViewModeChange = vi.fn();
    const onClearActiveForestFolder = vi.fn();
    await act(async () => {
      root!.render(
        <ForestOverview
          tabs={[
            ...tabs,
            {
              id: 'tab_3',
              title: 'Standalone Map',
              map: unlinkedMap,
              past: [],
              future: [],
              selectedNodeId: 'ID_M3',
            },
          ]}
          activeTabId="tab_1"
          viewMode="graph"
          onViewModeChange={onViewModeChange}
          activeForestFolder={{
            folderPath: 'C:\\forest',
            name: 'MyForest',
            scannedAt: 500,
            files: [],
          }}
          onClearActiveForestFolder={onClearActiveForestFolder}
          onSelectTabAndNode={onSelectTabAndNode}
          onNewTab={vi.fn()}
          onCloseOverview={onCloseOverview}
        />
      );
    });
    expect(container.querySelector('svg[aria-label="森林俯瞰表示"]')).not.toBeNull();
    expect(container.querySelectorAll('.forest-graph-node')).toHaveLength(3);
    expect(container.querySelectorAll('.forest-graph-node.dimmed')).toHaveLength(0);

    const clearFolderBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="森フォルダの読み込みを解除"]'
    );
    expect(clearFolderBtn).not.toBeNull();
    await act(async () => {
      clearFolderBtn?.click();
    });
    expect(onClearActiveForestFolder).toHaveBeenCalledTimes(1);

    const relatedBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.forest-scope-btn')
    ).find(btn => btn.textContent?.includes('関連のみ'));
    expect(relatedBtn).toBeTruthy();
    await act(async () => {
      relatedBtn?.click();
    });
    expect(container.querySelectorAll('.forest-graph-node')).toHaveLength(2);
  });

  it('triggers trash action from folder cards, saved open-tab cards, and graph inspector without opening cards', async () => {
    const savedMap = makeMap('ID_SAVED', 'Saved Map', 'Child');
    savedMap.root.children[0].link = 'forest://tab_unsaved';
    const unsavedMap = makeMap('ID_UNSAVED', 'Unsaved Map', 'Draft');
    const folderOnlyMap = makeMap('ID_FOLDER', 'Folder Only Map', 'Branch');
    folderOnlyMap.root.children[0].link = '../saved.mm';

    const tabs: MapTab[] = [
      {
        id: 'tab_saved',
        title: 'Saved Map',
        filePath: 'C:\\forest\\saved.mm',
        map: savedMap,
        past: [],
        future: [],
        selectedNodeId: 'ID_SAVED',
      },
      {
        id: 'tab_unsaved',
        title: 'Unsaved Map',
        map: unsavedMap,
        past: [],
        future: [],
        selectedNodeId: 'ID_UNSAVED',
      },
    ];

    const onSelectTabAndNode = vi.fn();
    const onOpenScannedMap = vi.fn();
    const onTrashMapFile = vi.fn();

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <ForestOverview
          tabs={tabs}
          activeTabId="tab_saved"
          onSelectTabAndNode={onSelectTabAndNode}
          onNewTab={vi.fn()}
          onCloseOverview={vi.fn()}
          activeForestFolder={{
            folderPath: 'C:\\forest',
            name: 'forest',
            scannedAt: 1000,
            files: [
              {
                filePath: 'C:\\forest\\saved.mm',
                fileName: 'saved.mm',
                relativePath: '.',
                map: savedMap,
                fileSize: 100,
              },
              {
                filePath: 'C:\\forest\\sub\\folder-only.mm',
                fileName: 'folder-only.mm',
                relativePath: 'sub',
                map: folderOnlyMap,
                fileSize: 100,
              },
            ],
          }}
          onOpenScannedMap={onOpenScannedMap}
          onTrashMapFile={onTrashMapFile}
        />
      );
    });

    // Only folder cards + saved open tab card get trash buttons (unsaved tab does not)
    const trashButtons = container.querySelectorAll<HTMLButtonElement>('.tree-card-trash-btn');
    expect(trashButtons).toHaveLength(3);

    const folderTrashBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Folder Only Map をゴミ箱へ移動"]'
    );
    expect(folderTrashBtn).not.toBeNull();
    await act(async () => {
      folderTrashBtn?.click();
    });
    expect(onTrashMapFile).toHaveBeenCalledWith({
      filePath: 'C:\\forest\\sub\\folder-only.mm',
      title: 'Folder Only Map',
    });
    expect(onOpenScannedMap).not.toHaveBeenCalled();

    const savedTabCardTrashBtn = Array.from(trashButtons).find(btn =>
      btn.getAttribute('aria-label')?.includes('Saved Map') &&
      btn.closest('.forest-cards-grid')?.previousElementSibling?.textContent?.includes('開いているタブ')
    );
    expect(savedTabCardTrashBtn).toBeTruthy();
    await act(async () => {
      savedTabCardTrashBtn?.click();
    });
    expect(onTrashMapFile).toHaveBeenCalledWith({
      filePath: 'C:\\forest\\saved.mm',
      title: 'Saved Map',
    });
    expect(onSelectTabAndNode).not.toHaveBeenCalled();

    // Verify Graph Inspector trash button passes backlinkCount and hides for unsaved tabs
    await act(async () => {
      root!.render(
        <ForestOverview
          tabs={tabs}
          activeTabId="tab_saved"
          viewMode="graph"
          onSelectTabAndNode={onSelectTabAndNode}
          onNewTab={vi.fn()}
          onCloseOverview={vi.fn()}
          activeForestFolder={{
            folderPath: 'C:\\forest',
            name: 'forest',
            scannedAt: 1000,
            files: [
              {
                filePath: 'C:\\forest\\saved.mm',
                fileName: 'saved.mm',
                relativePath: '.',
                map: savedMap,
                fileSize: 100,
              },
              {
                filePath: 'C:\\forest\\sub\\folder-only.mm',
                fileName: 'folder-only.mm',
                relativePath: 'sub',
                map: folderOnlyMap,
                fileSize: 100,
              },
            ],
          }}
          onOpenScannedMap={onOpenScannedMap}
          onTrashMapFile={onTrashMapFile}
        />
      );
    });

    const inspectorTrashBtn = container.querySelector<HTMLButtonElement>('.inspector-trash-btn');
    expect(inspectorTrashBtn).not.toBeNull();
    await act(async () => {
      inspectorTrashBtn?.click();
    });
    expect(onTrashMapFile).toHaveBeenLastCalledWith({
      filePath: 'C:\\forest\\saved.mm',
      title: 'Saved Map',
      backlinkCount: 1,
    });

    // Switch active tab to unsaved tab: inspector trash button should be omitted
    await act(async () => {
      root!.render(
        <ForestOverview
          tabs={[tabs[1]]}
          activeTabId="tab_unsaved"
          viewMode="graph"
          onSelectTabAndNode={onSelectTabAndNode}
          onNewTab={vi.fn()}
          onCloseOverview={vi.fn()}
          onTrashMapFile={onTrashMapFile}
        />
      );
    });
    expect(container.querySelector('.inspector-trash-btn')).toBeNull();
  });

  it('displays タスク一覧 tab with incomplete count badge and switches to ForestTasksView', async () => {
    const taskMap: FreeMindMap = {
      version: '1.0.1',
      root: {
        id: 'ID_TASK_ROOT',
        text: 'Task Map',
        icons: [],
        attributes: [],
        arrowLinks: [],
        hooks: [],
        children: [
          {
            id: 'ID_TASK_1',
            text: 'Cross Forest Task',
            icons: [],
            attributes: [
              { name: 'ステータス', value: '進行中' },
              { name: '優先度', value: '高' },
            ],
            arrowLinks: [],
            hooks: [],
            children: [],
          },
        ],
      },
    };
    const onSelectTabAndNode = vi.fn();
    const onCloseOverview = vi.fn();
    const onUpdateTask = vi.fn().mockResolvedValue(true);

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <ForestOverview
          tabs={[
            {
              id: 'tab_task',
              title: 'Task Map',
              map: taskMap,
              past: [],
              future: [],
              selectedNodeId: 'ID_TASK_ROOT',
            },
          ]}
          activeTabId="tab_task"
          onSelectTabAndNode={onSelectTabAndNode}
          onNewTab={vi.fn()}
          onCloseOverview={onCloseOverview}
          onUpdateTask={onUpdateTask}
        />
      );
    });

    const tasksTabBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.forest-view-toggle-btn')
    ).find(b => b.textContent?.includes('タスク一覧'));
    expect(tasksTabBtn?.textContent).toContain('1');

    await act(async () => {
      tasksTabBtn?.click();
    });

    expect(container.querySelector('.forest-tasks-shell')).not.toBeNull();
    expect(container.textContent).toContain('Cross Forest Task');

    const openBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Cross Forest Task をマップで開く"]'
    );
    await act(async () => {
      openBtn?.click();
    });
    expect(onSelectTabAndNode).toHaveBeenCalledWith('tab_task', 'ID_TASK_1');
    expect(onCloseOverview).toHaveBeenCalledTimes(1);
  });

  it('auto-discovers unopened linked and backlinking .mm maps in related graph scope and guards trash action', async () => {
    const prevElectronAPI = window.electronAPI;
    const readMmFileForGraph = vi.fn(async (targetPath: string) => {
      if (targetPath === '../external/target.mm') {
        return {
          ok: true as const,
          filePath: 'C:\\external\\target.mm',
          fileName: 'target.mm',
          xmlContent: '<map version="1.0.1"><node ID="ID_EXT" TEXT="External Linked Map"/></map>',
          fileSize: 80,
          modifiedTimeMs: 1_700_000_000_000,
        };
      }
      return { ok: false as const, code: 'NOT_FOUND' as const, error: 'not found' };
    });
    const scanContextFolderForGraph = vi.fn(async () => ({
      ok: true as const,
      source: 'same-folder' as const,
      folderPath: 'C:\\notes',
      folderName: 'notes',
      truncated: false,
      files: [
        {
          filePath: 'C:\\notes\\backlink.mm',
          fileName: 'backlink.mm',
          relativePath: '.',
          xmlContent:
            '<map version="1.0.1"><node ID="ID_BL" TEXT="Backlink Sibling">' +
            '<node ID="ID_BL_LINK" TEXT="ref" LINK="./anchor.mm"/>' +
            '</node></map>',
          fileSize: 90,
          modifiedTimeMs: 1_700_000_000_000,
        },
      ],
    }));

    window.electronAPI = {
      isElectron: true,
      getInitialFile: vi.fn(),
      onOpenFile: vi.fn(() => () => {}),
      openMmFile: vi.fn(),
      readFileByPath: vi.fn(),
      saveFile: vi.fn(),
      saveMmFileDialog: vi.fn(),
      pickTargetMmFile: vi.fn(),
      confirmUnsaved: vi.fn(),
      onRequestClose: vi.fn(() => () => {}),
      confirmAppClose: vi.fn(),
      readMmFileForGraph,
      scanContextFolderForGraph,
    };

    try {
      const anchorMap = makeMap('ID_ANCHOR', 'Anchor Map', 'External Link');
      anchorMap.root.children[0].link = '../external/target.mm';
      const onOpenScannedMap = vi.fn();
      const onTrashMapFile = vi.fn();

      root = createRoot(container);
      await act(async () => {
        root!.render(
          <ForestOverview
            tabs={[
              {
                id: 'tab_anchor',
                title: 'Anchor Map',
                filePath: 'C:\\notes\\anchor.mm',
                map: anchorMap,
                past: [],
                future: [],
                selectedNodeId: 'ID_ANCHOR',
              },
            ]}
            activeTabId="tab_anchor"
            viewMode="graph"
            graphScope="related"
            graphScopeFocusNodeId="tab:tab_anchor"
            onSelectTabAndNode={vi.fn()}
            onNewTab={vi.fn()}
            onCloseOverview={vi.fn()}
            onOpenScannedMap={onOpenScannedMap}
            onTrashMapFile={onTrashMapFile}
          />
        );
      });

      // Wait for async discovery effect to settle
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(scanContextFolderForGraph).toHaveBeenCalledWith('C:\\notes\\anchor.mm');
      expect(readMmFileForGraph).toHaveBeenCalledWith(
        '../external/target.mm',
        'C:\\notes\\anchor.mm'
      );

      const pill = container.querySelector('.forest-auto-discovery-pill');
      expect(pill?.textContent).toContain('同一フォルダ参照: notes');
      expect(pill?.textContent).toContain('＋リンク先 1件');

      const inspector = container.querySelector('.forest-graph-inspector')!;
      expect(inspector.textContent).toContain('External Linked Map');
      expect(inspector.textContent).toContain('Backlink Sibling');

      // Select auto-loaded linked file node: badge must reflect linked-file and trash must be hidden
      const linkedChip = Array.from(
        container.querySelectorAll<HTMLButtonElement>('.inspector-link-chip.outgoing')
      ).find(btn => btn.textContent?.includes('External Linked Map'));
      expect(linkedChip).toBeTruthy();

      await act(async () => {
        linkedChip?.click();
      });

      expect(container.querySelector('.inspector-source-badge')?.textContent).toBe(
        'リンク先の .mm（自動読込）'
      );
      expect(container.querySelector('.inspector-trash-btn')).toBeNull();

      await act(async () => {
        container.querySelector<HTMLButtonElement>('.inspector-open-btn')?.click();
      });
      expect(onOpenScannedMap).toHaveBeenCalledWith(
        expect.objectContaining({
          root: expect.objectContaining({ id: 'ID_EXT' }),
        }),
        'External Linked Map',
        'ID_EXT',
        'C:\\external\\target.mm'
      );
    } finally {
      window.electronAPI = prevElectronAPI;
    }
  });

  it('reflects scannedForestFolders incomplete tasks in header badge and renders them immediately', async () => {
    const openMap = makeMap('OPEN_ROOT', 'Open Map', 'Normal Child');
    const diskMap: FreeMindMap = {
      version: '1.0.1',
      root: {
        id: 'DISK_ROOT',
        text: 'Disk Roadmap',
        icons: [],
        attributes: [],
        arrowLinks: [],
        hooks: [],
        children: [
          {
            id: 'DISK_TASK_1',
            text: 'Auto Scanned Task',
            icons: [],
            attributes: [
              { name: 'ステータス', value: '未着手' },
              { name: '優先度', value: '高' },
            ],
            arrowLinks: [],
            hooks: [],
            children: [],
          },
          {
            id: 'DISK_TASK_2',
            text: 'Auto Scanned Done',
            icons: [{ builtin: 'button_ok' }],
            attributes: [{ name: 'ステータス', value: '完了' }],
            arrowLinks: [],
            hooks: [],
            children: [],
          },
        ],
      },
    };

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <ForestOverview
          tabs={[
            {
              id: 'tab_open',
              title: 'Open Map',
              map: openMap,
              past: [],
              future: [],
              selectedNodeId: 'OPEN_ROOT',
            },
          ]}
          activeTabId="tab_open"
          activeForestFolder={null}
          forestFolders={[{ folderPath: 'C:\\forest', name: 'forest', addedAt: 1 }]}
          scannedForestFolders={[
            {
              folderPath: 'C:\\forest',
              name: 'forest',
              scannedAt: 100,
              source: 'forest-folder',
              files: [
                {
                  filePath: 'C:\\forest\\roadmap.mm',
                  fileName: 'roadmap.mm',
                  relativePath: '.',
                  map: diskMap,
                  fileSize: 100,
                },
              ],
            },
          ]}
          onSelectTabAndNode={vi.fn()}
          onNewTab={vi.fn()}
          onCloseOverview={vi.fn()}
        />
      );
    });

    const tasksTabBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.forest-view-toggle-btn')
    ).find(b => b.textContent?.includes('タスク一覧'));
    expect(tasksTabBtn?.querySelector('.forest-view-badge')?.textContent).toBe('1');

    await act(async () => {
      tasksTabBtn?.click();
    });

    expect(container.textContent).toContain('Auto Scanned Task');
    expect(container.textContent).toContain('Auto Scanned Done');
  });

  it('shows maps from multiple scannedForestFolders in Graph view "all" scope and toggles back to open tabs only', async () => {
    const openMap = makeMap('OPEN_ROOT', 'Active Open Map', 'Child');
    const folder1Map = makeMap('F1_ROOT', 'Forest One Map', 'Child');
    const folder2Map = makeMap('F2_ROOT', 'Forest Two Map', 'Child');

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <ForestOverview
          tabs={[
            {
              id: 'tab_open',
              title: 'Active Open Map',
              filePath: 'C:\\forest1\\open.mm',
              map: openMap,
              past: [],
              future: [],
              selectedNodeId: 'OPEN_ROOT',
            },
          ]}
          activeTabId="tab_open"
          viewMode="graph"
          graphScope="all"
          activeForestFolder={null}
          forestFolders={[
            { folderPath: 'C:\\forest1', name: 'forest1', addedAt: 1 },
            { folderPath: 'C:\\forest2', name: 'forest2', addedAt: 2 },
          ]}
          scannedForestFolders={[
            {
              folderPath: 'C:\\forest1',
              name: 'forest1',
              scannedAt: 100,
              source: 'forest-folder',
              files: [
                {
                  filePath: 'C:\\forest1\\one.mm',
                  fileName: 'one.mm',
                  relativePath: '.',
                  map: folder1Map,
                  fileSize: 100,
                },
              ],
            },
            {
              folderPath: 'C:\\forest2',
              name: 'forest2',
              scannedAt: 100,
              source: 'forest-folder',
              files: [
                {
                  filePath: 'C:\\forest2\\two.mm',
                  fileName: 'two.mm',
                  relativePath: '.',
                  map: folder2Map,
                  fileSize: 100,
                },
              ],
            },
          ]}
          onSelectTabAndNode={vi.fn()}
          onNewTab={vi.fn()}
          onCloseOverview={vi.fn()}
        />
      );
    });

    expect(container.textContent).toContain('Active Open Map');
    expect(container.textContent).toContain('Forest One Map');
    expect(container.textContent).toContain('Forest Two Map');

    const scopeSelect = container.querySelector<HTMLSelectElement>(
      '.forest-tasks-folder-control select.forest-tasks-select'
    );
    expect(scopeSelect).not.toBeNull();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      setter?.call(scopeSelect, '__tabs_only__');
      scopeSelect?.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(container.textContent).toContain('Active Open Map');
    expect(container.textContent).not.toContain('Forest One Map');
    expect(container.textContent).not.toContain('Forest Two Map');
  });
});
