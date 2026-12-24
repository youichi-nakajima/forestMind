import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapTab } from '../../hooks/useMindMap';
import { I18nProvider } from '../../i18n/I18nProvider';
import { LANGUAGE_STORAGE_KEY } from '../../i18n';
import type { FreeMindMap, FreeMindNode } from '../../types/freemind';
import type { ActiveForestFolderData } from '../../types/workspace';
import { RightSidePanel } from '../RightSidePanel';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeNode(overrides: Partial<FreeMindNode> & { id: string; text: string }): FreeMindNode {
  return {
    icons: [],
    attributes: [],
    arrowLinks: [],
    hooks: [],
    children: [],
    ...overrides,
  };
}

function makeMap(root: FreeMindNode): FreeMindMap {
  return { version: '1.0.1', root };
}

function setInputValue(input: HTMLInputElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  descriptor?.set?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('RightSidePanel', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;

  beforeEach(() => {
    window.localStorage.clear();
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

  const sampleCurrentMap = makeMap(
    makeNode({
      id: 'cur-root',
      text: 'Main Map',
      children: [makeNode({ id: 'cur-target', text: 'Selected Topic' })],
    })
  );

  const sampleOtherMap = makeMap(
    makeNode({
      id: 'other-root',
      text: 'Reference Map',
      children: [makeNode({ id: 'other-child', text: 'Architecture Memo' })],
    })
  );

  const sampleTabs: MapTab[] = [
    {
      id: 'tab-main',
      title: 'Main Map',
      filePath: 'C:/Forest/main.mm',
      map: sampleCurrentMap,
      past: [],
      future: [],
      selectedNodeId: 'cur-target',
    },
  ];

  const sampleFolders: ActiveForestFolderData[] = [
    {
      folderPath: 'C:/Forest',
      name: 'Forest',
      scannedAt: 1000,
      files: [
        {
          filePath: 'C:/Forest/ref.mm',
          fileName: 'ref.mm',
          relativePath: '.',
          map: sampleOtherMap,
          fileSize: 100,
        },
      ],
    },
  ];

  const renderPanel = async (
    overrides: Partial<React.ComponentProps<typeof RightSidePanel>> = {},
    locale: 'ja' | 'en' = 'ja'
  ) => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, locale);
    if (!root) {
      root = createRoot(container);
    }
    const props: React.ComponentProps<typeof RightSidePanel> = {
      activeTab: 'search',
      onChangeTab: vi.fn(),
      onClose: vi.fn(),
      selectedNode: sampleCurrentMap.root.children[0],
      map: sampleCurrentMap,
      activeTabId: 'tab-main',
      currentFilePath: 'C:/Forest/main.mm',
      onUpdateNode: vi.fn(),
      tabs: sampleTabs,
      scannedForestFolders: sampleFolders,
      isScanningForestFolders: false,
      linkApplyMode: 'replace-selected',
      onChangeLinkApplyMode: vi.fn(),
      onApplyLink: vi.fn(),
      onOpenHit: vi.fn(),
      onOpenDetailedModal: vi.fn(),
      ...overrides,
    };

    await act(async () => {
      root!.render(
        <I18nProvider>
          <RightSidePanel {...props} />
        </I18nProvider>
      );
      await Promise.resolve();
    });
    return props;
  };

  it('switches between Properties and Search tabs and preserves search query', async () => {
    const onChangeTab = vi.fn();
    await renderPanel({ activeTab: 'search', onChangeTab });

    const input = container.querySelector<HTMLInputElement>('.side-search-input');
    expect(input).not.toBeNull();
    await act(async () => {
      setInputValue(input!, 'Architecture');
    });
    expect(input!.value).toBe('Architecture');

    // Re-render on properties tab
    await renderPanel({ activeTab: 'properties', onChangeTab });
    expect(container.querySelector('.side-search-input')).toBeNull();
    expect(container.querySelector('.panel-content')).not.toBeNull();

    // Switch back to search tab -> keyword preserved
    await renderPanel({ activeTab: 'search', onChangeTab });
    const restoredInput = container.querySelector<HTMLInputElement>('.side-search-input');
    expect(restoredInput?.value).toBe('Architecture');
  });

  it('renders link actions, mode toggle, and hides node link button for root hits', async () => {
    const onChangeLinkApplyMode = vi.fn();
    const onApplyLink = vi.fn();
    const onOpenHit = vi.fn();
    const onOpenDetailedModal = vi.fn();

    await renderPanel({
      activeTab: 'search',
      onChangeLinkApplyMode,
      onApplyLink,
      onOpenHit,
      onOpenDetailedModal,
    });

    expect(container.querySelector('.side-search-target-name')?.textContent).toBe('Selected Topic');

    // Toggle apply mode
    const radioButtons = container.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    expect(radioButtons).toHaveLength(2);
    await act(async () => {
      radioButtons[1].click();
    });
    expect(onChangeLinkApplyMode).toHaveBeenCalledWith('add-child');

    // Empty query shows root nodes only -> no Node link button
    expect(container.textContent).toContain('ルートリンク');
    expect(container.textContent).not.toContain('ノードリンク');

    // Search for child node
    const input = container.querySelector<HTMLInputElement>('.side-search-input')!;
    await act(async () => {
      setInputValue(input, 'Architecture');
    });

    const card = container.querySelector('.side-search-card');
    expect(card?.textContent).toContain('Architecture Memo');

    const buttons = Array.from(card!.querySelectorAll<HTMLButtonElement>('.side-search-action-btn'));
    expect(buttons.map(b => b.textContent?.trim())).toEqual(['ルートリンク', 'ノードリンク', '開く']);

    await act(async () => {
      buttons[0].click();
      buttons[1].click();
      buttons[2].click();
    });

    expect(onApplyLink).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ nodeId: 'other-child' }),
      'root'
    );
    expect(onApplyLink).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ nodeId: 'other-child' }),
      'node'
    );
    expect(onOpenHit).toHaveBeenCalledWith(expect.objectContaining({ nodeId: 'other-child' }));

    // Detailed search modal trigger
    const modalBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="詳細検索モーダルを開く（一覧・CSV出力）"]'
    );
    expect(modalBtn).not.toBeNull();
    await act(async () => {
      modalBtn!.click();
    });
    expect(onOpenDetailedModal).toHaveBeenCalledTimes(1);
  });

  it('disables link buttons when no node is selected while keeping Open enabled, and renders in English', async () => {
    await renderPanel({ activeTab: 'search', selectedNode: null }, 'en');

    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    expect(tabs.map(t => t.textContent?.trim())).toEqual(['Properties', 'Search']);

    const input = container.querySelector<HTMLInputElement>('.side-search-input')!;
    await act(async () => {
      setInputValue(input, 'Architecture');
    });

    const buttons = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.side-search-card .side-search-action-btn')
    );
    expect(buttons.map(b => b.textContent?.trim())).toEqual(['Root link', 'Node link', 'Open']);
    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(true);
    expect(buttons[2].disabled).toBe(false);
  });
});
