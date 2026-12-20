import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getBuiltinTemplates } from '../../data/builtinTemplates';
import type { MapTab } from '../../hooks/useMindMap';
import { I18nProvider } from '../../i18n/I18nProvider';
import type { FreeMindMap } from '../../types/freemind';
import { ForestGraphView } from '../ForestGraphView';
import { ForestOverview } from '../ForestOverview';
import { ForestTasksView } from '../ForestTasksView';
import { SaveTemplateModal } from '../SaveTemplateModal';
import { TemplateGalleryModal } from '../TemplateGalleryModal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeBilingualTaskMap(): FreeMindMap {
  return {
    version: '1.0.1',
    root: {
      id: 'ROOT_1',
      text: 'Roadmap Map',
      icons: [],
      attributes: [],
      arrowLinks: [],
      hooks: [],
      children: [
        {
          id: 'TASK_JA',
          text: 'Ship English Release',
          icons: [],
          attributes: [
            { name: 'ステータス', value: '進行中' },
            { name: '優先度', value: '高' },
          ],
          arrowLinks: [],
          hooks: [],
          children: [],
        },
        {
          id: 'TASK_LINK',
          text: 'Related Link',
          link: 'forest://tab_2',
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

describe('Phase 3 English localization (Forest View & Templates)', () => {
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

  const tabs: MapTab[] = [
    {
      id: 'tab_1',
      title: 'Roadmap Map',
      map: makeBilingualTaskMap(),
      past: [],
      future: [],
      selectedNodeId: 'ROOT_1',
    },
    {
      id: 'tab_2',
      title: 'Design Notes',
      map: {
        version: '1.0.1',
        root: {
          id: 'ROOT_2',
          text: 'Design Notes',
          icons: [],
          attributes: [],
          arrowLinks: [],
          hooks: [],
          children: [],
        },
      },
      past: [],
      future: [],
      selectedNodeId: 'ROOT_2',
    },
  ];

  it('renders ForestOverview cards view in English', async () => {
    root = createRoot(container);
    await act(async () => {
      root!.render(
        <I18nProvider initialSetting="en">
          <ForestOverview
            tabs={tabs}
            activeTabId="tab_1"
            onSelectTabAndNode={vi.fn()}
            onNewTab={vi.fn()}
            onCloseOverview={vi.fn()}
            onPickAndAddForestFolder={vi.fn()}
            forestFolders={[{ folderPath: 'C:\\Work', name: 'Work', addedAt: 1 }]}
            recentFiles={[
              { filePath: 'C:\\Work\\notes.mm', fileName: 'notes.mm', lastOpenedAt: 2 },
            ]}
          />
        </I18nProvider>
      );
    });

    const text = container.textContent || '';
    expect(text).toContain('forestMind Forest Overview');
    expect(text).toContain('Cards');
    expect(text).toContain('Graph');
    expect(text).toContain('Tasks');
    expect(text).toContain('Back to Editor');
    expect(text).toContain('Forest Folders (Workspace)');
    expect(text).toContain('Add Folder');
    expect(text).toContain('Recent Files');
    expect(text).toContain('Mind Maps (Open Tabs)');
    expect(text).toContain('Add New Map');
    expect(text).toContain('Links to other maps: 1');
  });

  it('renders ForestGraphView in English with English species and season labels', async () => {
    root = createRoot(container);
    await act(async () => {
      root!.render(
        <I18nProvider initialSetting="en">
          <ForestGraphView
            tabs={tabs}
            activeTabId="tab_1"
            onOpenNode={vi.fn()}
          />
        </I18nProvider>
      );
    });

    const text = container.textContent || '';
    expect(text).toContain('Full Forest');
    expect(text).toContain('Related Only');
    expect(text).toContain('Season Colors: ON');
    expect(text).toContain('This week (≤7d)');
    expect(text).toContain('Fullscreen');
    expect(text).toContain('Currently Editing');
    expect(text).toContain('Outgoing Links (1)');
    expect(text).toContain('Backlinks (0)');
    expect(text).toContain('Open this map');
    expect(container.querySelector('svg[aria-label="Forest knowledge graph"]')).not.toBeNull();
  });

  it('renders ForestTasksView in English and translates JA-tagged attributes for display', async () => {
    root = createRoot(container);
    await act(async () => {
      root!.render(
        <I18nProvider initialSetting="en">
          <ForestTasksView
            tabs={tabs}
            onOpenTask={vi.fn()}
            onUpdateTask={vi.fn().mockResolvedValue(true)}
          />
        </I18nProvider>
      );
    });

    const text = container.textContent || '';
    expect(text).toContain('Incomplete');
    expect(text).toContain('In Progress');
    expect(text).toContain('Waiting');
    expect(text).toContain('Priority: High');
    expect(text).toContain('Overdue');
    expect(text).toContain('Due Today');
    expect(text).toContain('Done');
    expect(text).toContain('Ship English Release');
    expect(container.querySelector('select[aria-label="Status for Ship English Release"]')).not.toBeNull();

    // Switch to Board view and confirm English Kanban headers
    const boardBtn = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.forest-tasks-mode-btn')
    ).find(b => b.textContent?.includes('Board'));
    expect(boardBtn).toBeTruthy();

    await act(async () => {
      boardBtn?.click();
    });

    const colTitles = Array.from(
      container.querySelectorAll('.forest-kanban-col-title')
    ).map(el => el.textContent);
    expect(colTitles).toEqual(['Todo', 'In Progress', 'Waiting', 'Done']);
  });

  it('renders TemplateGalleryModal and SaveTemplateModal in English', async () => {
    const enTemplates = [...getBuiltinTemplates('en')];
    root = createRoot(container);
    await act(async () => {
      root!.render(
        <I18nProvider initialSetting="en">
          <TemplateGalleryModal
            isOpen={true}
            mode="new-map"
            templates={enTemplates}
            onApplyTemplate={vi.fn()}
            onOpenSaveTemplate={vi.fn()}
            onClose={vi.fn()}
          />
        </I18nProvider>
      );
    });

    const galleryText = container.textContent || '';
    expect(galleryText).toContain('Create New Mind Map');
    expect(galleryText).toContain('All');
    expect(galleryText).toContain('My Templates');
    expect(galleryText).toContain('Project Plan / WBS');
    expect(galleryText).toContain('Structure Preview');
    expect(galleryText).toContain('Create from Template');

    await act(async () => {
      root!.render(
        <I18nProvider initialSetting="en">
          <SaveTemplateModal
            isOpen={true}
            mapTitle="Launch Plan"
            mapNodeCount={10}
            selectedBranchTitle="Marketing"
            selectedBranchNodeCount={3}
            defaultScope="map"
            onConfirmSave={vi.fn()}
            onClose={vi.fn()}
          />
        </I18nProvider>
      );
    });

    const saveText = container.textContent || '';
    expect(saveText).toContain('Save as Custom Template');
    expect(saveText).toContain('Entire Map');
    expect(saveText).toContain('Selected Branch Only');
    expect(saveText).toContain('Template Name (required)');
    expect(saveText).toContain('Group (optional)');
    expect(saveText).toContain('Save Template');
  });
});
