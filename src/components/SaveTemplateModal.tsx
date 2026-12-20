import React, { useEffect, useState } from 'react';
import { AlertTriangle, BookmarkPlus, Folder, Info, X } from 'lucide-react';
import { useI18n } from '../i18n/context';
import {
  getTemplateCategoryLabel,
  PRESET_TEMPLATE_CATEGORIES,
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
  const { t, locale } = useI18n();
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
      : mapTitle || t('saveTemplate.defaultName')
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
        : mapTitle || t('saveTemplate.defaultName')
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
            <h3 id="save-template-title">{t('saveTemplate.title')}</h3>
          </div>
          <button
            type="button"
            className="panel-close-btn"
            aria-label={t('common.close')}
            title={t('common.close')}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <form className="save-template-form" onSubmit={handleSubmit}>
          <div className="modal-body branch-modal-body">
            {canSaveBranch && (
              <div className="template-form-group">
                <span className="template-option-label">{t('saveTemplate.scopeLabel')}</span>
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
                      <strong>{t('saveTemplate.scopeMap')}</strong>
                      <p>
                        {mapTitle || t('common.untitledMap')} ·{' '}
                        {t('saveTemplate.nodeCount', { count: mapNodeCount })}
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
                      <strong>{t('saveTemplate.scopeBranch')}</strong>
                      <p>
                        {selectedBranchTitle} ·{' '}
                        {t('saveTemplate.nodeCount', { count: selectedBranchNodeCount })}
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {hasForestFolders && (
              <div className="template-form-group">
                <span className="template-option-label">
                  {t('saveTemplate.destinationLabel')}
                </span>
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
                      <strong>{t('saveTemplate.destForestTitle')}</strong>
                      <p>{t('saveTemplate.destForestDesc')}</p>
                      {destination === 'forest-folder' && (
                        <div
                          className="template-save-folder-details"
                          onClick={e => e.stopPropagation()}
                        >
                          {forestFolders.length > 1 && (
                            <select
                              className="template-forest-select"
                              aria-label={t('saveTemplate.destForestSelectAria')}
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
                      <strong>{t('saveTemplate.destLocalTitle')}</strong>
                      <p>{t('saveTemplate.destLocalDesc')}</p>
                    </div>
                  </label>
                </div>
              </div>
            )}

            <div className="template-form-group">
              <label htmlFor="save-template-name" className="template-option-label">
                {t('saveTemplate.nameLabel')}
              </label>
              <input
                id="save-template-name"
                type="text"
                className="template-title-input"
                placeholder={t('saveTemplate.namePlaceholder')}
                value={name}
                onChange={e => setName(e.target.value)}
                autoFocus
              />
              {willOverwrite && (
                <div className="template-overwrite-warn" role="status">
                  <AlertTriangle size={13} />
                  <span>{t('saveTemplate.overwriteWarn')}</span>
                </div>
              )}
            </div>

            <div className="template-form-group">
              <span className="template-option-label">{t('saveTemplate.groupLabel')}</span>
              <div
                className="template-group-chips"
                role="group"
                aria-label={t('saveTemplate.groupAria')}
              >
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
                  {t('saveTemplate.groupNone')}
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
                    {getTemplateCategoryLabel(cat, locale)}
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
                placeholder={t('saveTemplate.groupPlaceholder')}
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
                {t('saveTemplate.descLabel')}
              </label>
              <textarea
                id="save-template-desc"
                rows={2}
                className="template-desc-textarea"
                placeholder={t('saveTemplate.descPlaceholder')}
                value={description}
                onChange={e => setDescription(e.target.value)}
              />
            </div>

            <div className="template-form-group">
              <span className="template-option-label">{t('saveTemplate.iconLabel')}</span>
              <div
                className="template-emoji-grid"
                role="radiogroup"
                aria-label={t('saveTemplate.iconAria')}
              >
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
                {t('saveTemplate.placeholderHintPrefix')}
                <code>{'{{date}}'}</code> · <code>{'{{datetime}}'}</code> ·{' '}
                <code>{'{{weekday}}'}</code> · <code>{'{{title}}'}</code>
                {t('saveTemplate.placeholderHintSuffix')}
              </div>
              {!hasForestFolders && (
                <div className="template-hint-sub">
                  {t('saveTemplate.noForestHintPrefix')}
                  <code>_templates/</code>
                  {t('saveTemplate.noForestHintMiddle')}
                  <code>.mm</code>
                  {t('saveTemplate.noForestHintSuffix')}
                </div>
              )}
            </div>
          </div>

          <div className="branch-modal-footer">
            <button type="button" className="toolbar-btn secondary" onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="toolbar-btn primary-action-btn"
              disabled={!trimmedName}
            >
              <BookmarkPlus size={14} />
              <span>{t('saveTemplate.submitBtn')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
