import React, { useEffect, useState } from 'react';
import { AlertTriangle, BookmarkPlus, Folder, Info, X } from 'lucide-react';
import {
  PRESET_TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_LABELS,
  TEMPLATE_EMOJI_CHOICES,
  type TemplateCategory,
} from '../types/template';
import type { ForestFolderEntry } from '../types/workspace';
import {
  resolveTemplateGroupInput,
  sanitizeTemplateFileBaseName,
} from '../utils/mapTemplates';
import { normalizeWorkspacePathKey } from '../utils/workspaceStorage';

export interface SaveTemplateModalProps {
  isOpen: boolean;
  mapTitle: string;
  mapNodeCount: number;
  selectedBranchTitle?: string | null;
  selectedBranchNodeCount?: number;
  defaultScope?: 'map' | 'branch';
  forestFolders?: ForestFolderEntry[];
  defaultForestFolderPath?: string | null;
  existingFolderTemplateFileNames?: string[];
  existingCustomGroups?: string[];
  onConfirmSave: (payload: {
    name: string;
    description: string;
    icon: string;
    scope: 'map' | 'branch';
    category?: TemplateCategory;
    group?: string;
    destination?: 'forest-folder' | 'local';
    forestFolderPath?: string;
  }) => void;
  onClose: () => void;
}

export const SaveTemplateModal: React.FC<SaveTemplateModalProps> = ({
  isOpen,
  mapTitle,
  mapNodeCount,
  selectedBranchTitle,
  selectedBranchNodeCount = 0,
  defaultScope = 'map',
  forestFolders = [],
  defaultForestFolderPath,
  existingFolderTemplateFileNames = [],
  existingCustomGroups = [],
  onConfirmSave,
  onClose,
}) => {
  const canSaveBranch = Boolean(selectedBranchTitle);
  const hasForestFolders = forestFolders.length > 0;
  const resolvedInitialScope: 'map' | 'branch' =
    defaultScope === 'branch' && canSaveBranch ? 'branch' : 'map';

  const [scope, setScope] = useState<'map' | 'branch'>(resolvedInitialScope);
  const [destination, setDestination] = useState<'forest-folder' | 'local'>(
    hasForestFolders ? 'forest-folder' : 'local'
  );
  const [selectedFolderPath, setSelectedFolderPath] = useState<string>(
    defaultForestFolderPath || forestFolders[0]?.folderPath || ''
  );
  const [name, setName] = useState(() =>
    resolvedInitialScope === 'branch' && selectedBranchTitle
      ? selectedBranchTitle
      : mapTitle || 'マイテンプレート'
  );
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('⭐');
  const [selectedCategory, setSelectedCategory] = useState<TemplateCategory>('custom');
  const [customGroupInput, setCustomGroupInput] = useState('');

  const forestFoldersKey = forestFolders.map(f => f.folderPath).join('\0');

  useEffect(() => {
    if (!isOpen) return;
    const initialScope: 'map' | 'branch' =
      defaultScope === 'branch' && Boolean(selectedBranchTitle) ? 'branch' : 'map';
    setScope(initialScope);
    setDestination(forestFolders.length > 0 ? 'forest-folder' : 'local');
    setSelectedFolderPath(defaultForestFolderPath || forestFolders[0]?.folderPath || '');
    setName(
      initialScope === 'branch' && selectedBranchTitle
        ? selectedBranchTitle
        : mapTitle || 'マイテンプレート'
    );
    setDescription('');
    setIcon('⭐');
    setSelectedCategory('custom');
    setCustomGroupInput('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, defaultScope, mapTitle, selectedBranchTitle, forestFoldersKey, defaultForestFolderPath]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const trimmedName = name.trim();
  const targetFolder =
    forestFolders.find(f => f.folderPath === selectedFolderPath) || forestFolders[0];
  const safeFileName = `${sanitizeTemplateFileBaseName(trimmedName || 'template')}.mm`;
  const effectiveDefaultPath = defaultForestFolderPath || forestFolders[0]?.folderPath || '';
  const isSameFolderAsDefault =
    Boolean(targetFolder) &&
    normalizeWorkspacePathKey(targetFolder.folderPath) ===
      normalizeWorkspacePathKey(effectiveDefaultPath);
  const isExistingMatch = existingFolderTemplateFileNames.some(
    existing => existing.toLowerCase() === safeFileName.toLowerCase()
  );
  const willOverwrite =
    destination === 'forest-folder' &&
    Boolean(trimmedName) &&
    isSameFolderAsDefault &&
    isExistingMatch;

  const handleScopeChange = (nextScope: 'map' | 'branch') => {
    setScope(nextScope);
    if (nextScope === 'branch' && selectedBranchTitle) {
      if (!name.trim() || name.trim() === mapTitle.trim()) {
        setName(selectedBranchTitle);
      }
    } else if (nextScope === 'map' && selectedBranchTitle) {
      if (!name.trim() || name.trim() === selectedBranchTitle.trim()) {
        setName(mapTitle);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedName) return;
    const useForestFolder = destination === 'forest-folder' && Boolean(targetFolder);
    const resolvedGroup = resolveTemplateGroupInput({
      category: selectedCategory,
      group: customGroupInput,
    });
    onConfirmSave({
      name: trimmedName,
      description: description.trim(),
      icon,
      scope: canSaveBranch ? scope : 'map',
      category: resolvedGroup.category,
      ...(resolvedGroup.group ? { group: resolvedGroup.group } : {}),
      destination: useForestFolder ? 'forest-folder' : 'local',
      ...(useForestFolder && targetFolder ? { forestFolderPath: targetFolder.folderPath } : {}),
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-dialog branch-modal-dialog save-template-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-template-title"
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <BookmarkPlus size={19} className="modal-icon" />
            <h3 id="save-template-title">マイテンプレートとして保存</h3>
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

        <form className="save-template-form" onSubmit={handleSubmit}>
          <div className="modal-body branch-modal-body">
            {canSaveBranch && (
              <div className="template-form-group">
                <span className="template-option-label">保存範囲</span>
                <div className="branch-option-list">
                  <label
                    className={`branch-option-item ${scope === 'map' ? 'selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="template-save-scope"
                      checked={scope === 'map'}
                      onChange={() => handleScopeChange('map')}
                    />
                    <div>
                      <strong>マップ全体</strong>
                      <p>
                        {mapTitle || '無題マップ'} · {mapNodeCount} ノード
                      </p>
                    </div>
                  </label>
                  <label
                    className={`branch-option-item ${scope === 'branch' ? 'selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="template-save-scope"
                      checked={scope === 'branch'}
                      onChange={() => handleScopeChange('branch')}
                    />
                    <div>
                      <strong>選択中のブランチのみ</strong>
                      <p>
                        {selectedBranchTitle} · {selectedBranchNodeCount} ノード
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {hasForestFolders && (
              <div className="template-form-group">
                <span className="template-option-label">保存先</span>
                <div className="branch-option-list">
                  <label
                    className={`branch-option-item ${
                      destination === 'forest-folder' ? 'selected' : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="template-save-dest"
                      checked={destination === 'forest-folder'}
                      onChange={() => setDestination('forest-folder')}
                    />
                    <div className="template-dest-content">
                      <strong>森フォルダに .mm ファイルとして保存（同期対応）</strong>
                      <p>
                        通常の .mm ファイルとして保存されるため、クラウド同期・Git 共有や直接編集が可能です。
                      </p>
                      {destination === 'forest-folder' && (
                        <div
                          className="template-save-folder-details"
                          onClick={e => e.stopPropagation()}
                        >
                          {forestFolders.length > 1 && (
                            <select
                              className="template-forest-select"
                              aria-label="保存先の森フォルダ"
                              value={targetFolder?.folderPath || ''}
                              onChange={e => setSelectedFolderPath(e.target.value)}
                            >
                              {forestFolders.map(folder => (
                                <option key={folder.folderPath} value={folder.folderPath}>
                                  {folder.name}
                                </option>
                              ))}
                            </select>
                          )}
                          <div className="template-save-path-preview">
                            <Folder size={12} />
                            <span>
                              {targetFolder?.name}/_templates/{safeFileName}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </label>

                  <label
                    className={`branch-option-item ${destination === 'local' ? 'selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="template-save-dest"
                      checked={destination === 'local'}
                      onChange={() => setDestination('local')}
                    />
                    <div>
                      <strong>アプリ内に保存（この PC のみ）</strong>
                      <p>森フォルダに依存せず、アプリ設定内に保存します。</p>
                    </div>
                  </label>
                </div>
              </div>
            )}

            <div className="template-form-group">
              <label htmlFor="save-template-name" className="template-option-label">
                テンプレート名（必須）
              </label>
              <input
                id="save-template-name"
                type="text"
                className="template-title-input"
                placeholder="例: 週次定例アジェンダ"
                value={name}
                onChange={e => setName(e.target.value)}
                autoFocus
              />
              {willOverwrite && (
                <div className="template-overwrite-warn" role="status">
                  <AlertTriangle size={13} />
                  <span>同名のテンプレートファイルが存在するため上書き保存されます</span>
                </div>
              )}
            </div>

            <div className="template-form-group">
              <span className="template-option-label">グループ（任意）</span>
              <div className="template-group-chips" role="group" aria-label="テンプレートグループ">
                <button
                  type="button"
                  className={`template-group-chip ${
                    selectedCategory === 'custom' && !customGroupInput.trim() ? 'selected' : ''
                  }`}
                  onClick={() => {
                    setSelectedCategory('custom');
                    setCustomGroupInput('');
                  }}
                >
                  指定なし
                </button>
                {PRESET_TEMPLATE_CATEGORIES.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    className={`template-group-chip ${
                      selectedCategory === cat && !customGroupInput.trim() ? 'selected' : ''
                    }`}
                    onClick={() => {
                      setSelectedCategory(cat);
                      setCustomGroupInput('');
                    }}
                  >
                    {TEMPLATE_CATEGORY_LABELS[cat]}
                  </button>
                ))}
                {existingCustomGroups.map(groupName => (
                  <button
                    key={groupName}
                    type="button"
                    className={`template-group-chip custom-group ${
                      customGroupInput.trim() === groupName ? 'selected' : ''
                    }`}
                    onClick={() => {
                      setSelectedCategory('custom');
                      setCustomGroupInput(groupName);
                    }}
                  >
                    {groupName}
                  </button>
                ))}
              </div>
              <input
                id="save-template-group"
                type="text"
                className="template-title-input"
                placeholder="または新しいグループ名を入力（例: 日報・週次）"
                value={customGroupInput}
                onChange={e => {
                  setCustomGroupInput(e.target.value);
                  if (e.target.value.trim()) {
                    setSelectedCategory('custom');
                  }
                }}
              />
            </div>

            <div className="template-form-group">
              <label htmlFor="save-template-desc" className="template-option-label">
                説明（任意）
              </label>
              <textarea
                id="save-template-desc"
                rows={2}
                className="template-desc-textarea"
                placeholder="どんな用途で使うテンプレートかメモを残せます"
                value={description}
                onChange={e => setDescription(e.target.value)}
              />
            </div>

            <div className="template-form-group">
              <span className="template-option-label">アイコン</span>
              <div className="template-emoji-grid" role="radiogroup" aria-label="テンプレートアイコン">
                {TEMPLATE_EMOJI_CHOICES.map(emoji => (
                  <button
                    key={emoji}
                    type="button"
                    aria-pressed={icon === emoji}
                    className={`template-emoji-btn ${icon === emoji ? 'selected' : ''}`}
                    onClick={() => setIcon(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="branch-modal-note template-placeholder-hint">
              <Info size={15} />
              <div>
                ノード本文や属性値に <code>{'{{date}}'}</code>・<code>{'{{datetime}}'}</code>・
                <code>{'{{weekday}}'}</code>・<code>{'{{title}}'}</code> を書いておくと、作成／差し込み時に自動で展開されます。
              </div>
              {!hasForestFolders && (
                <div className="template-hint-sub">
                  ※ 森フォルダを登録すると、各森フォルダ内の <code>_templates/</code> に <code>.mm</code> ファイルとして同期保存できます。
                </div>
              )}
            </div>
          </div>

          <div className="branch-modal-footer">
            <button type="button" className="toolbar-btn secondary" onClick={onClose}>
              キャンセル
            </button>
            <button
              type="submit"
              className="toolbar-btn primary-action-btn"
              disabled={!trimmedName}
            >
              <BookmarkPlus size={14} />
              <span>テンプレートを保存</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
