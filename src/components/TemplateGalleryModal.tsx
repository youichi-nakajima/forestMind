import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Calendar,
  Clock,
  Folder,
  GitBranch,
  LayoutTemplate,
  Pencil,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  TEMPLATE_CATEGORY_LABELS,
  type MapTemplate,
  type TemplateCategory,
  type TemplateUsageMap,
} from '../types/template';
import type { ForestFolderEntry } from '../types/workspace';
import {
  expandTemplatePlaceholders,
  extractCustomGroupNames,
  summarizeTemplatePreview,
  type TemplatePreviewSummary,
} from '../utils/mapTemplates';

export interface TemplateGalleryModalProps {
  isOpen: boolean;
  mode: 'new-map' | 'insert-branch';
  templates: MapTemplate[];
  templateUsage?: TemplateUsageMap;
  targetNodeText?: string;
  forestFolders?: ForestFolderEntry[];
  selectedForestFolderPath?: string | null;
  isLoadingFolderTemplates?: boolean;
  onSelectForestFolder?: (folderPath: string) => void;
  onRefreshFolderTemplates?: () => void;
  onEditTemplateFile?: (template: MapTemplate) => void;
  onApplyTemplate: (
    template: MapTemplate,
    options: { titleOverride?: string; includeRoot: boolean }
  ) => void;
  onDeleteCustomTemplate?: (templateId: string) => void;
  onOpenSaveTemplate?: () => void;
  onClose: () => void;
}

type FilterKey = 'all' | TemplateCategory | `group:${string}`;

const BASE_CATEGORY_ORDER: readonly ('all' | TemplateCategory)[] = [
  'all',
  'custom',
  'project',
  'meeting',
  'thinking',
  'study',
  'general',
];

export const TemplateGalleryModal: React.FC<TemplateGalleryModalProps> = ({
  isOpen,
  mode,
  templates,
  templateUsage = {},
  targetNodeText,
  forestFolders = [],
  selectedForestFolderPath,
  isLoadingFolderTemplates = false,
  onSelectForestFolder,
  onRefreshFolderTemplates,
  onEditTemplateFile,
  onApplyTemplate,
  onDeleteCustomTemplate,
  onOpenSaveTemplate,
  onClose,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<FilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [titleOverride, setTitleOverride] = useState('');
  const [includeRoot, setIncludeRoot] = useState(true);

  const availableTemplates = useMemo(() => {
    if (mode === 'insert-branch') {
      return templates.filter(t => t.id !== 'builtin_blank');
    }
    return templates;
  }, [templates, mode]);

  const previewById = useMemo(() => {
    const map = new Map<string, TemplatePreviewSummary>();
    const now = new Date();
    for (const tpl of availableTemplates) {
      map.set(tpl.id, summarizeTemplatePreview(tpl, now));
    }
    return map;
  }, [availableTemplates]);

  const customGroups = useMemo(
    () => extractCustomGroupNames(availableTemplates),
    [availableTemplates]
  );

  const filterTabs = useMemo(() => {
    const counts: Record<string, number> = {
      all: availableTemplates.length,
      custom: 0,
      project: 0,
      meeting: 0,
      thinking: 0,
      study: 0,
      general: 0,
    };
    for (const tpl of availableTemplates) {
      if (!tpl.isBuiltin) {
        counts.custom += 1;
      }
      if (tpl.category !== 'custom') {
        counts[tpl.category] = (counts[tpl.category] ?? 0) + 1;
      }
      if (tpl.group) {
        const gKey = `group:${tpl.group}`;
        counts[gKey] = (counts[gKey] ?? 0) + 1;
      }
    }

    const tabs: Array<{ key: FilterKey; label: string; count: number }> = [];
    for (const cat of BASE_CATEGORY_ORDER) {
      const count = counts[cat] ?? 0;
      if (cat === 'all' || cat === 'custom' || count > 0) {
        tabs.push({
          key: cat,
          label: cat === 'all' ? 'すべて' : TEMPLATE_CATEGORY_LABELS[cat],
          count,
        });
      }
      if (cat === 'custom') {
        for (const groupName of customGroups) {
          const gKey = `group:${groupName}` as FilterKey;
          tabs.push({
            key: gKey,
            label: groupName,
            count: counts[gKey] ?? 0,
          });
        }
      }
    }
    return tabs;
  }, [availableTemplates, customGroups]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availableTemplates.filter(tpl => {
      if (selectedFilter === 'custom') {
        if (tpl.isBuiltin) return false;
      } else if (selectedFilter.startsWith('group:')) {
        const targetGroup = selectedFilter.slice('group:'.length);
        if (tpl.group !== targetGroup) return false;
      } else if (selectedFilter !== 'all') {
        if (tpl.category !== selectedFilter) return false;
      }

      if (!q) return true;
      if (tpl.name.toLowerCase().includes(q)) return true;
      if (tpl.description.toLowerCase().includes(q)) return true;
      if (tpl.group && tpl.group.toLowerCase().includes(q)) return true;
      const preview = previewById.get(tpl.id);
      if (preview) {
        if (preview.rootText.toLowerCase().includes(q)) return true;
        if (
          preview.branches.some(
            b =>
              b.text.toLowerCase().includes(q) ||
              b.children.some(c => c.toLowerCase().includes(q))
          )
        ) {
          return true;
        }
      }
      return false;
    });
  }, [availableTemplates, selectedFilter, searchQuery, previewById]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedFilter('all');
    setSearchQuery('');
    setTitleOverride('');
    setIncludeRoot(true);
    setSelectedTemplateId(availableTemplates[0]?.id || '');
  }, [isOpen, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen) return;
    if (
      filteredTemplates.length > 0 &&
      !filteredTemplates.some(t => t.id === selectedTemplateId)
    ) {
      setSelectedTemplateId(filteredTemplates[0].id);
    }
  }, [isOpen, filteredTemplates, selectedTemplateId]);

  const selectedTemplate =
    filteredTemplates.find(t => t.id === selectedTemplateId) ||
    availableTemplates.find(t => t.id === selectedTemplateId) ||
    filteredTemplates[0] ||
    null;

  const selectedPreview = selectedTemplate
    ? previewById.get(selectedTemplate.id)
    : undefined;

  const cannotInsertWithoutRoot =
    mode === 'insert-branch' &&
    !includeRoot &&
    Boolean(selectedPreview && selectedPreview.childCount === 0);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (
        e.key === 'Enter' &&
        !e.isComposing &&
        mode === 'new-map' &&
        selectedTemplate &&
        !cannotInsertWithoutRoot
      ) {
        const activeTag = (document.activeElement?.tagName || '').toLowerCase();
        if (
          activeTag !== 'input' &&
          activeTag !== 'textarea' &&
          activeTag !== 'select' &&
          activeTag !== 'button'
        ) {
          e.preventDefault();
          e.stopPropagation();
          onApplyTemplate(selectedTemplate, {
            titleOverride: titleOverride.trim() || undefined,
            includeRoot,
          });
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [
    isOpen,
    mode,
    selectedTemplate,
    cannotInsertWithoutRoot,
    titleOverride,
    includeRoot,
    onApplyTemplate,
    onClose,
  ]);

  if (!isOpen) return null;

  const computedTitlePreview = (() => {
    if (!selectedTemplate || !selectedPreview) return '';
    const trimmed = titleOverride.trim();
    if (!trimmed) return selectedPreview.rootText;
    const now = new Date();
    const defaultRaw =
      selectedTemplate.map?.root.text || selectedPreview.rootText || '{{title}}';
    if (/\{\{\s*title\s*\}\}/i.test(defaultRaw)) {
      return expandTemplatePlaceholders(defaultRaw, { now, title: trimmed });
    }
    return expandTemplatePlaceholders(trimmed, { now, title: trimmed });
  })();

  const handleConfirm = () => {
    if (!selectedTemplate || cannotInsertWithoutRoot) return;
    onApplyTemplate(selectedTemplate, {
      titleOverride: mode === 'new-map' ? titleOverride.trim() || undefined : undefined,
      includeRoot,
    });
  };

  const activeForestEntry =
    forestFolders.find(f => f.folderPath === selectedForestFolderPath) ||
    forestFolders[0];

  const myTemplateCount = availableTemplates.filter(t => !t.isBuiltin).length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-dialog template-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-gallery-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <LayoutTemplate size={19} className="modal-icon" />
            <h3 id="template-gallery-title">
              {mode === 'insert-branch'
                ? 'テンプレートから枝を差し込む'
                : '新しいマインドマップを作成'}
            </h3>
          </div>
          <button
            type="button"
            className="panel-close-btn"
            aria-label="閉じる"
            title="閉じる"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="template-filter-bar">
          <div className="template-category-tabs" role="tablist" aria-label="テンプレートカテゴリ">
            {filterTabs.map(tab => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selectedFilter === tab.key}
                className={`template-category-tab ${
                  selectedFilter === tab.key ? 'active' : ''
                }`}
                onClick={() => setSelectedFilter(tab.key)}
              >
                <span>{tab.label}</span>
                <span className="template-category-count">{tab.count}</span>
              </button>
            ))}
          </div>

          <div className="template-search-box">
            <Search size={14} className="template-search-icon" />
            <input
              type="text"
              className="template-search-input"
              placeholder="テンプレートを検索..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="template-search-clear"
                aria-label="検索をクリア"
                onClick={() => setSearchQuery('')}
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {forestFolders.length > 0 && (
          <div className="template-forest-bar">
            <div className="template-forest-bar-left">
              <Folder size={13} className="template-forest-icon" />
              <span className="template-forest-label">同期フォルダ:</span>
              {forestFolders.length > 1 && onSelectForestFolder ? (
                <select
                  className="template-forest-select"
                  aria-label="テンプレートを読み込む森フォルダ"
                  value={activeForestEntry?.folderPath || ''}
                  onChange={e => onSelectForestFolder(e.target.value)}
                >
                  {forestFolders.map(folder => (
                    <option key={folder.folderPath} value={folder.folderPath}>
                      {folder.name}/_templates
                    </option>
                  ))}
                </select>
              ) : (
                <span className="template-forest-path">
                  {activeForestEntry?.name}/_templates
                </span>
              )}
            </div>
            {onRefreshFolderTemplates && (
              <button
                type="button"
                className="template-refresh-btn"
                title="_templates フォルダを再読み込み"
                disabled={isLoadingFolderTemplates}
                onClick={onRefreshFolderTemplates}
              >
                <RefreshCw
                  size={12}
                  className={isLoadingFolderTemplates ? 'spin' : undefined}
                />
                <span>再読み込み</span>
              </button>
            )}
          </div>
        )}

        <div className="modal-body template-gallery-layout">
          <div className="template-card-list" role="listbox" aria-label="テンプレート一覧">
            {filteredTemplates.length === 0 ? (
              <div className="template-empty-state">
                {selectedFilter === 'custom' && myTemplateCount === 0 ? (
                  <>
                    <p>マイテンプレートはまだ保存されていません。</p>
                    <p className="template-empty-sub">
                      {forestFolders.length > 0
                        ? `ツールバーの「保存 ▾」またはノード右クリックメニューから「${activeForestEntry?.name}/_templates」に .mm ファイルとして同期保存できます。`
                        : 'ツールバーの「保存 ▾」またはノード右クリックメニューから、作成したマップやブランチを登録できます。'}
                    </p>
                  </>
                ) : (
                  <p>条件に一致するテンプレートが見つかりませんでした。</p>
                )}
              </div>
            ) : (
              filteredTemplates.map(tpl => {
                const preview = previewById.get(tpl.id);
                const isSelected = selectedTemplate?.id === tpl.id;
                const isForestFile = tpl.source === 'forest-folder';
                const customGroupLabel =
                  !tpl.isBuiltin
                    ? tpl.group ||
                      (tpl.category !== 'custom'
                        ? TEMPLATE_CATEGORY_LABELS[tpl.category]
                        : undefined)
                    : undefined;
                const hasRecentUsage = Boolean(templateUsage[tpl.id]);

                return (
                  <div
                    key={tpl.id}
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={0}
                    className={`template-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    onDoubleClick={() => {
                      setSelectedTemplateId(tpl.id);
                      if (
                        mode === 'insert-branch' &&
                        !includeRoot &&
                        preview &&
                        preview.childCount === 0
                      ) {
                        return;
                      }
                      onApplyTemplate(tpl, {
                        titleOverride:
                          mode === 'new-map' ? titleOverride.trim() || undefined : undefined,
                        includeRoot,
                      });
                    }}
                    onKeyDown={e => {
                      if (e.key === ' ') {
                        e.preventDefault();
                        setSelectedTemplateId(tpl.id);
                      } else if (e.key === 'Enter') {
                        e.preventDefault();
                        setSelectedTemplateId(tpl.id);
                        if (
                          !(
                            mode === 'insert-branch' &&
                            !includeRoot &&
                            preview &&
                            preview.childCount === 0
                          )
                        ) {
                          onApplyTemplate(tpl, {
                            titleOverride:
                              mode === 'new-map' ? titleOverride.trim() || undefined : undefined,
                            includeRoot,
                          });
                        }
                      }
                    }}
                  >
                    <div className="template-card-top">
                      <span className="template-card-icon" aria-hidden="true">
                        {tpl.icon}
                      </span>
                      <div className="template-card-heading">
                        <strong>{tpl.name}</strong>
                        <div className="template-card-badges">
                          {hasRecentUsage && (
                            <span className="template-badge recent" title="直近使用したテンプレート">
                              <Clock size={10} />
                              <span>最近使用</span>
                            </span>
                          )}
                          <span
                            className={`template-badge ${
                              tpl.isBuiltin ? 'builtin' : isForestFile ? 'forest' : 'custom'
                            }`}
                          >
                            {tpl.isBuiltin
                              ? TEMPLATE_CATEGORY_LABELS[tpl.category]
                              : isForestFile
                                ? `${tpl.forestFolderName || '森'}/_templates`
                                : 'マイ (ローカル)'}
                          </span>
                          {customGroupLabel && (
                            <span className="template-badge group">
                              <Tag size={10} />
                              <span>{customGroupLabel}</span>
                            </span>
                          )}
                          {preview && (
                            <span className="template-badge nodes">
                              {preview.nodeCount} ノード
                            </span>
                          )}
                          {preview?.hasPlaceholders && (
                            <span
                              className="template-badge placeholder"
                              title="作成時に日付・タイトル等を自動展開します"
                            >
                              <Calendar size={10} />
                              <span>自動展開</span>
                            </span>
                          )}
                        </div>
                      </div>
                      {!tpl.isBuiltin && (
                        <div className="template-card-actions">
                          {isForestFile && tpl.filePath && onEditTemplateFile && (
                            <button
                              type="button"
                              className="template-edit-btn"
                              title="テンプレートの .mm ファイルを開いて編集"
                              aria-label={`${tpl.name} を編集`}
                              onClick={e => {
                                e.stopPropagation();
                                onEditTemplateFile(tpl);
                              }}
                            >
                              <Pencil size={13} />
                            </button>
                          )}
                          {onDeleteCustomTemplate && (
                            <button
                              type="button"
                              className="template-delete-btn"
                              title={
                                isForestFile
                                  ? 'テンプレート .mm ファイルをゴミ箱へ移動'
                                  : 'このマイテンプレートを削除'
                              }
                              aria-label={`${tpl.name} を削除`}
                              onClick={e => {
                                e.stopPropagation();
                                const confirmMsg = isForestFile
                                  ? `テンプレート「${tpl.fileName || `${tpl.name}.mm`}」を OS のゴミ箱へ移動しますか？`
                                  : `マイテンプレート「${tpl.name}」を削除しますか？`;
                                if (window.confirm(confirmMsg)) {
                                  onDeleteCustomTemplate(tpl.id);
                                }
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                    {tpl.description && (
                      <p className="template-card-desc">{tpl.description}</p>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <aside className="template-preview-pane">
            {selectedTemplate && selectedPreview ? (
              <>
                <div className="template-preview-header">
                  <span className="template-preview-icon" aria-hidden="true">
                    {selectedTemplate.icon}
                  </span>
                  <div>
                    <h4>{selectedTemplate.name}</h4>
                    <p>{selectedTemplate.description}</p>
                  </div>
                </div>

                {mode === 'insert-branch' && (
                  <div className="branch-summary-card template-target-card">
                    <div className="branch-summary-label">差し込み先の親ノード</div>
                    <div className="branch-summary-title">
                      {targetNodeText || '(選択ノード)'}
                    </div>
                  </div>
                )}

                <div className="template-preview-tree-box">
                  <div className="template-preview-section-label">構成プレビュー</div>
                  <div className="template-preview-root">
                    <GitBranch size={13} />
                    <span>
                      {mode === 'new-map'
                        ? computedTitlePreview
                        : selectedPreview.rootText}
                    </span>
                  </div>
                  {selectedPreview.branches.length === 0 ? (
                    <p className="template-preview-empty-children">
                      子ノードなし（シンプルなルートから開始）
                    </p>
                  ) : (
                    <ul className="template-preview-branches">
                      {selectedPreview.branches.map((branch, idx) => (
                        <li key={idx} className="template-preview-branch">
                          <span className="template-preview-branch-name">{branch.text}</span>
                          {branch.children.length > 0 && (
                            <ul className="template-preview-children">
                              {branch.children.map((child, cIdx) => (
                                <li key={cIdx}>{child}</li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {mode === 'new-map' ? (
                  <div className="template-option-box">
                    <label htmlFor="template-title-override" className="template-option-label">
                      マップタイトル（任意）
                    </label>
                    <input
                      id="template-title-override"
                      type="text"
                      className="template-title-input"
                      placeholder={
                        selectedTemplate.defaultTitle || selectedTemplate.name
                      }
                      value={titleOverride}
                      onChange={e => setTitleOverride(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleConfirm();
                        }
                      }}
                    />
                    <div className="template-title-preview">
                      適用後ルート名: <strong>{computedTitlePreview}</strong>
                    </div>
                  </div>
                ) : (
                  <div className="template-option-box">
                    <label className="branch-checkbox-row">
                      <input
                        type="checkbox"
                        checked={includeRoot}
                        onChange={e => setIncludeRoot(e.target.checked)}
                      />
                      <span>テンプレートのルートノードを含めて子ブランチにする</span>
                    </label>
                    {cannotInsertWithoutRoot && (
                      <p className="template-option-warn">
                        このテンプレートには子ノードがないため、ルートを含めて差し込んでください。
                      </p>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="template-preview-empty">
                左側からテンプレートを選択してください。
              </div>
            )}
          </aside>
        </div>

        <div className="branch-modal-footer template-modal-footer">
          <div className="template-footer-left">
            {mode === 'new-map' && onOpenSaveTemplate && (
              <button
                type="button"
                className="toolbar-btn secondary"
                onClick={onOpenSaveTemplate}
              >
                <BookmarkPlus size={14} />
                <span>現在のマップをテンプレート保存…</span>
              </button>
            )}
          </div>
          <div className="template-footer-right">
            <button type="button" className="toolbar-btn secondary" onClick={onClose}>
              キャンセル
            </button>
            <button
              type="button"
              className="toolbar-btn primary-action-btn"
              disabled={!selectedTemplate || cannotInsertWithoutRoot}
              onClick={handleConfirm}
            >
              <LayoutTemplate size={14} />
              <span>
                {mode === 'insert-branch'
                  ? 'ここへ枝を差し込む'
                  : 'このテンプレートで作成'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
