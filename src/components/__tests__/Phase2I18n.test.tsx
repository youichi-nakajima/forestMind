import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../i18n/I18nProvider';
import { generateCsvExport } from '../../services/freeMindSearchEngine';
import type { FreeMindMap, FreeMindNode } from '../../types/freemind';
import { EMPTY_MAP_FILTER, toggleFilterAttribute } from '../../utils/mapFilter';
import { buildGhostSubtreeFromPreview } from '../../utils/portalNodes';
import { BranchSplitModal } from '../BranchSplitModal';
import { HelpModal } from '../HelpModal';
import { MapFilterBar } from '../MapFilterBar';
import { NodeContextMenu } from '../NodeContextMenu';
import { NodePropertiesPanel } from '../NodePropertiesPanel';
import { QuickStylePalette } from '../QuickStylePalette';
import { TabBar } from '../TabBar';
import { Toolbar } from '../Toolbar';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeNode(id: string, text: string, extra: Partial<FreeMindNode> = {}): FreeMindNode {
  return {
    id,
    text,
    icons: [],
    attributes: [],
    arrowLinks: [],
    hooks: [],
    children: [],
    ...extra,
  };
}

describe('Phase 2 English localization & Option A UI integration', () => {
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

  it('renders Toolbar, TabBar, NodeContextMenu, BranchSplitModal, and HelpModal in English', async () => {
    const sampleMap: FreeMindMap = {
      version: '1.0.1',
      root: makeNode('r1', 'Project Root', { children: [makeNode('c1', 'Child')] }),
    };

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <I18nProvider initialSetting="en">
          <Toolbar
            onUndo={vi.fn()}
            onRedo={vi.fn()}
            canUndo={false}
            canRedo={false}
            onImportXml={vi.fn()}
            onImportMarkdown={vi.fn()}
            onExportXml={vi.fn()}
            onExportMarkdown={vi.fn()}
            onUnfoldAll={vi.fn()}
            onFoldAll={vi.fn()}
            onOpenHelp={vi.fn()}
            onOpenSearcher={vi.fn()}
            searchQuery="abc"
            onSearchChange={vi.fn()}
            searchResultCount={0}
            currentSearchIndex={0}
            onNextSearch={vi.fn()}
            onPrevSearch={vi.fn()}
            onToggleQuickPalette={vi.fn()}
            onTogglePresentation={vi.fn()}
            onOpenRelatedOverview={vi.fn()}
            onToggleFilterBar={vi.fn()}
          />
          <TabBar
            tabs={[
              {
                id: 't1',
                title: 'Tab 1',
                map: sampleMap,
                past: [],
                future: [],
                selectedNodeId: 'r1',
                isDirty: true,
              },
            ]}
            activeTabId="t1"
            onSelectTab={vi.fn()}
            onCloseTab={vi.fn()}
            onNewTab={vi.fn()}
            onToggleForestView={vi.fn()}
          />
          <NodeContextMenu
            x={10}
            y={10}
            nodeText="Child"
            selectedCount={1}
            isTrueMapRoot={false}
            isFocusedRoot={false}
            hasChildren={false}
            isFolded={false}
            onAddChild={vi.fn()}
            onAddSibling={vi.fn()}
            onEditText={vi.fn()}
            onToggleFold={vi.fn()}
            onCopy={vi.fn()}
            onCut={vi.fn()}
            onPaste={vi.fn()}
            onDuplicate={vi.fn()}
            onCopyNodeLink={vi.fn()}
            onToggleFocus={vi.fn()}
            onOpenQuickPalette={vi.fn()}
            onOpenProperties={vi.fn()}
            onDelete={vi.fn()}
            onClose={vi.fn()}
          />
          <BranchSplitModal
            isOpen={true}
            branchNode={sampleMap.root.children[0]}
            isElectron={true}
            hasSourceFilePath={true}
            onConfirmSplit={vi.fn()}
            onClose={vi.fn()}
          />
          <HelpModal isOpen={true} onClose={vi.fn()} />
        </I18nProvider>
      );
    });

    const text = container.textContent || '';
    expect(text).toContain('Quick Style');
    expect(text).toContain('Replay');
    expect(text).toContain('Related');
    expect(text).toContain('0 hits');
    expect(text).toContain('Forest View');
    expect(text).toContain('Add Child Node');
    expect(text).toContain('Copy Link to This Node');
    expect(text).toContain('Split Branch into Separate Map');
    expect(text).toContain('Keyboard Shortcuts & Guide');
    expect(text).toContain('FreeMind 1.0.1 Compatibility:');
  });

  it('highlights Japanese attributes in English QuickStylePalette/MapFilterBar and preserves existing due-date key in NodePropertiesPanel', async () => {
    const jaNode = makeNode('n_ja', 'タスク', {
      attributes: [
        { name: 'ステータス', value: '進行中' },
        { name: '優先度', value: '高' },
        { name: '期限', value: '2026-12-30' },
      ],
    });
    const freshNode = makeNode('n_new', 'New Task');
    const onUpdateJa = vi.fn();
    const onUpdateNew = vi.fn();
    const onToggleAttribute = vi.fn();

    const criteria = toggleFilterAttribute(EMPTY_MAP_FILTER, 'ステータス', '進行中');

    root = createRoot(container);
    await act(async () => {
      root!.render(
        <I18nProvider initialSetting="en">
          <QuickStylePalette
            isOpen={true}
            selectedNodes={[jaNode]}
            isDarkMode={false}
            onSelectColor={vi.fn()}
            onClearColor={vi.fn()}
            onToggleIcon={vi.fn()}
            onClearIcons={vi.fn()}
            onToggleAttribute={onToggleAttribute}
            onSetDueDate={vi.fn()}
            onClose={vi.fn()}
          />
          <MapFilterBar
            isOpen={true}
            criteria={criteria}
            matchedCount={1}
            currentMatchIndex={0}
            isDarkMode={false}
            onToggleColor={vi.fn()}
            onToggleIcon={vi.fn()}
            onToggleAttribute={vi.fn()}
            onPrevMatch={vi.fn()}
            onNextMatch={vi.fn()}
            onClear={vi.fn()}
            onClose={vi.fn()}
          />
          <div id="panel-ja">
            <NodePropertiesPanel
              node={jaNode}
              map={{ version: '1.0.1', root: jaNode }}
              onUpdate={onUpdateJa}
              onClose={vi.fn()}
            />
          </div>
          <div id="panel-new">
            <NodePropertiesPanel
              node={freshNode}
              map={{ version: '1.0.1', root: freshNode }}
              onUpdate={onUpdateNew}
              onClose={vi.fn()}
            />
          </div>
        </I18nProvider>
      );
    });

    // QuickStylePalette shows English labels and highlights JA equivalent active attrs
    const inProgressBtn = container.querySelector<HTMLButtonElement>(
      '.quick-style-palette button[title="Status: In Progress"]'
    );
    expect(inProgressBtn?.classList.contains('active')).toBe(true);
    const highBtn = container.querySelector<HTMLButtonElement>(
      '.quick-style-palette button[title="Priority: High"]'
    );
    expect(highBtn?.classList.contains('active')).toBe(true);

    // MapFilterBar highlights English equivalent of JA filter criterion
    const filterInProgress = container.querySelector<HTMLButtonElement>(
      '.map-filter-bar button[title="Status: In Progress"]'
    );
    expect(filterInProgress?.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('.map-filter-count')?.textContent).toBe('1/1 matches');

    // NodePropertiesPanel preserves existing 期限 key on JA node, writes Due on fresh node in EN mode
    const jaDueInput = container.querySelector<HTMLInputElement>('#panel-ja input[type="date"]')!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    await act(async () => {
      setter?.call(jaDueInput, '2026-12-31');
      jaDueInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onUpdateJa).toHaveBeenCalledWith({
      attributes: [
        { name: 'ステータス', value: '進行中' },
        { name: '優先度', value: '高' },
        { name: '期限', value: '2026-12-31' },
      ],
    });

    const newDueInput = container.querySelector<HTMLInputElement>('#panel-new input[type="date"]')!;
    await act(async () => {
      setter?.call(newDueInput, '2026-12-28');
      newDueInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onUpdateNew).toHaveBeenCalledWith({
      attributes: [{ name: 'Due', value: '2026-12-28' }],
    });
  });

  it('localizes portal ghost placeholders and CSV export headers in English', () => {
    const loading = buildGhostSubtreeFromPreview(
      {
        sourceNodeId: 's1',
        targetKind: 'file',
        targetTitle: 'Target',
        status: 'loading',
      },
      { locale: 'en' }
    );
    expect(loading.entryNode.text).toBe('Loading portal…');

    const csv = generateCsvExport(
      [
        {
          id: '1',
          fileName: 'plan.mm',
          relativePath: '.',
          breadcrumbPath: 'Root > Task',
          nodeId: 'n1',
          nodeText: 'Task',
          icons: ['flag'],
          formattedModifiedTime: '2026/12/20 09:00:00',
          map: { version: '1.0.1', root: makeNode('n1', 'Task') },
        },
      ],
      'en'
    );
    expect(csv).toContain('File Name,Folder,Hierarchy Path,Node Text,Icons,Modified,Link');
    expect(csv).toContain('Important');
  });
});
