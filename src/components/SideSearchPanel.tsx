import React, { useEffect, useMemo, useRef } from 'react';
import {
  Search,
  X,
  RefreshCw,
  FolderSearch,
  ExternalLink,
  Link2,
  GitBranch,
  FileText,
  Target,
  Loader2,
} from 'lucide-react';
import { useI18n } from '../i18n/context';
import type { MapTab } from '../hooks/useMindMap';
import { SEARCH_ICON_MAP, SEARCH_ICON_OPTIONS } from '../services/freeMindSearchEngine';
import type { FreeMindNode } from '../types/freemind';
import type { ActiveForestFolderData } from '../types/workspace';
import { getNodeIconLabel } from '../utils/quickStyle';
import {
  buildSearchResultLink,
  collectSideSearchSources,
  executeSideSearch,
  type SearchLinkApplyMode,
  type SideSearchHit,
  type SideSearchScope,
} from '../utils/sideSearchPanel';
import { getNodePlainText } from '../utils/treeUtils';

interface SideSearchPanelProps {
  tabs: MapTab[];
  activeTabId: string;
  activeFilePath?: string;
  selectedNode: FreeMindNode | null;
  scannedForestFolders: ActiveForestFolderData[];
  isScanningForestFolders: boolean;
  linkApplyMode: SearchLinkApplyMode;
  keyword: string;
  scope: SideSearchScope;
  iconBuiltin: string;
  onKeywordChange: (keyword: string) => void;
  onScopeChange: (scope: SideSearchScope) => void;
  onIconBuiltinChange: (iconBuiltin: string) => void;
  onChangeLinkApplyMode: (mode: SearchLinkApplyMode) => void;
  onApplyLink: (hit: SideSearchHit, linkKind: 'root' | 'node') => void;
  onOpenHit: (hit: SideSearchHit) => void;
  onRescanForestFolders?: () => void;
  onOpenDetailedModal: () => void;
  isActiveTab: boolean;
}

export const SideSearchPanel: React.FC<SideSearchPanelProps> = ({
  tabs,
  activeTabId,
  activeFilePath,
  selectedNode,
  scannedForestFolders,
  isScanningForestFolders,
  linkApplyMode,
  keyword,
  scope,
  iconBuiltin,
  onKeywordChange,
  onScopeChange,
  onIconBuiltinChange,
  onChangeLinkApplyMode,
  onApplyLink,
  onOpenHit,
  onRescanForestFolders,
  onOpenDetailedModal,
  isActiveTab,
}) => {
  const { locale, t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isActiveTab) {
      inputRef.current?.focus();
    }
  }, [isActiveTab]);

  const sources = useMemo(
    () =>
      collectSideSearchSources({
        tabs,
        activeTabId,
        scannedForestFolders,
        scope,
      }),
    [tabs, activeTabId, scannedForestFolders, scope]
  );

  const searchOutput = useMemo(
    () =>
      executeSideSearch(
        sources,
        { keyword, iconBuiltin },
        { activeTabId, activeFilePath, maxResults: 150 }
      ),
    [sources, keyword, iconBuiltin, activeTabId, activeFilePath]
  );

  const targetNodeLabel = selectedNode
    ? getNodePlainText(selectedNode) || t('common.untitledNode')
    : '';

  const summaryText = useMemo(() => {
    if (searchOutput.isMapListMode) {
      return t('sideSearch.mapListSummary', { count: searchOutput.totalCount });
    }
    if (searchOutput.truncated) {
      return t('sideSearch.hitsTruncated', {
        shown: searchOutput.hits.length,
        total: searchOutput.totalCount,
      });
    }
    return t('sideSearch.hitsSummary', { count: searchOutput.totalCount });
  }, [searchOutput, t]);

  return (
    <div className="side-search-panel">
      {/* Target Node & Apply Mode Toggle */}
      <div className="side-search-target-box">
        <div className="side-search-target-row">
          <Target size={13} className="side-search-target-icon" />
          <span className="side-search-target-label">{t('sideSearch.targetNodeLabel')}</span>
          {selectedNode ? (
            <span className="side-search-target-name" title={targetNodeLabel}>
              {targetNodeLabel}
            </span>
          ) : (
            <span className="side-search-target-empty">{t('sideSearch.noTargetNode')}</span>
          )}
        </div>

        <div
          className="style-segmented-control side-search-mode-toggle"
          role="radiogroup"
          aria-label={t('sideSearch.applyModeLabel')}
        >
          <button
            type="button"
            role="radio"
            aria-checked={linkApplyMode === 'replace-selected'}
            className={`segment-btn ${linkApplyMode === 'replace-selected' ? 'active' : ''}`}
            onClick={() => onChangeLinkApplyMode('replace-selected')}
          >
            {t('sideSearch.applyModeReplace')}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={linkApplyMode === 'add-child'}
            className={`segment-btn ${linkApplyMode === 'add-child' ? 'active' : ''}`}
            onClick={() => onChangeLinkApplyMode('add-child')}
          >
            {t('sideSearch.applyModeAddChild')}
          </button>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="side-search-controls">
        <div className="side-search-input-wrap">
          <Search size={14} className="side-search-input-icon" />
          <input
            ref={inputRef}
            type="text"
            className="form-input side-search-input"
            placeholder={t('sideSearch.keywordPlaceholder')}
            aria-label={t('sideSearch.keywordPlaceholder')}
            value={keyword}
            onChange={e => onKeywordChange(e.target.value)}
          />
          {keyword && (
            <button
              type="button"
              className="side-search-clear-btn"
              onClick={() => onKeywordChange('')}
              aria-label={t('common.clear')}
              title={t('common.clear')}
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="side-search-filter-row">
          <select
            className="form-input side-search-select"
            aria-label="Search scope"
            value={scope}
            onChange={e => onScopeChange(e.target.value as SideSearchScope)}
          >
            <option value="all">{t('sideSearch.scopeAll')}</option>
            <option value="open-tabs">{t('sideSearch.scopeOpenTabs')}</option>
            <option value="current-map">{t('sideSearch.scopeCurrentMap')}</option>
          </select>

          <select
            className="form-input side-search-select side-search-icon-select"
            aria-label={t('searcher.iconLabel')}
            value={iconBuiltin}
            onChange={e => onIconBuiltinChange(e.target.value)}
          >
            <option value="">{t('searcher.allIcons')}</option>
            {SEARCH_ICON_OPTIONS.map(ic => (
              <option key={ic.builtin} value={ic.builtin}>
                {ic.emoji} {getNodeIconLabel(ic.builtin, locale)}
              </option>
            ))}
          </select>

          {onRescanForestFolders && (
            <button
              type="button"
              className="side-search-tool-btn"
              onClick={onRescanForestFolders}
              disabled={isScanningForestFolders}
              title={t('sideSearch.rescanTitle')}
              aria-label={t('sideSearch.rescanTitle')}
            >
              <RefreshCw size={13} className={isScanningForestFolders ? 'spin' : undefined} />
            </button>
          )}

          <button
            type="button"
            className="side-search-tool-btn"
            onClick={onOpenDetailedModal}
            title={t('sideSearch.openModalTitle')}
            aria-label={t('sideSearch.openModalTitle')}
          >
            <FolderSearch size={13} />
          </button>
        </div>
      </div>

      {/* Summary Bar */}
      <div className="side-search-summary">
        <span>{summaryText}</span>
        {isScanningForestFolders && (
          <span className="side-search-scanning">
            <Loader2 size={12} className="spin" />
            <span>{t('sideSearch.scanning')}</span>
          </span>
        )}
      </div>

      {/* Results List */}
      <div className="side-search-results">
        {sources.length === 0 ? (
          <div className="side-search-empty">{t('sideSearch.noSources')}</div>
        ) : searchOutput.hits.length === 0 ? (
          <div className="side-search-empty">{t('sideSearch.noHits')}</div>
        ) : (
          searchOutput.hits.map(hit => {
            const canLinkRoot =
              buildSearchResultLink({
                hit,
                linkKind: 'root',
                activeTabId,
                activeFilePath,
              }) !== null;
            const canLinkNode =
              buildSearchResultLink({
                hit,
                linkKind: 'node',
                activeTabId,
                activeFilePath,
              }) !== null;

            const rootDisabled = !selectedNode || !canLinkRoot;
            const nodeDisabled = !selectedNode || !canLinkNode;
            const rootDisabledReason = !selectedNode
              ? t('sideSearch.disabledNoTarget')
              : !canLinkRoot
                ? t('sideSearch.disabledCannotLink')
                : t('sideSearch.actionRootLinkTitle');
            const nodeDisabledReason = !selectedNode
              ? t('sideSearch.disabledNoTarget')
              : !canLinkNode
                ? t('sideSearch.disabledCannotLink')
                : t('sideSearch.actionNodeLinkTitle');

            const metaLocation =
              hit.folderName && hit.relativePath && hit.relativePath !== '.'
                ? `${hit.folderName}/${hit.relativePath}/${hit.fileName}`
                : hit.folderName
                  ? `${hit.folderName}/${hit.fileName}`
                  : hit.fileName;

            return (
              <div
                key={hit.id}
                className="side-search-card"
                onDoubleClick={() => onOpenHit(hit)}
              >
                <div className="side-search-card-header">
                  <div className="side-search-card-title" title={hit.nodeText}>
                    {hit.icons.slice(0, 3).map((ic, idx) => (
                      <span
                        key={`${ic}-${idx}`}
                        className="side-search-card-icon"
                        title={SEARCH_ICON_MAP[ic] ? getNodeIconLabel(ic, locale) : ic}
                      >
                        {SEARCH_ICON_MAP[ic]?.emoji || '📌'}
                      </span>
                    ))}
                    <span className="side-search-card-text">{hit.nodeText}</span>
                  </div>
                  <div className="side-search-badges">
                    {hit.isCurrentMap && (
                      <span className="side-search-badge current">
                        {t('sideSearch.badgeCurrent')}
                      </span>
                    )}
                    {!hit.isCurrentMap && hit.sourceKind === 'open-tab' && (
                      <span className="side-search-badge tab">{t('sideSearch.badgeTab')}</span>
                    )}
                    {hit.isRootNode && (
                      <span className="side-search-badge root">{t('sideSearch.badgeRoot')}</span>
                    )}
                  </div>
                </div>

                <div className="side-search-card-meta">
                  <div className="side-search-card-file" title={metaLocation}>
                    <FileText size={11} />
                    <span>{metaLocation}</span>
                  </div>
                  {!hit.isRootNode && (
                    <div className="side-search-card-breadcrumb" title={hit.breadcrumbPath}>
                      {hit.breadcrumbPath}
                    </div>
                  )}
                </div>

                <div className="side-search-card-actions">
                  <button
                    type="button"
                    className="side-search-action-btn"
                    disabled={rootDisabled}
                    title={rootDisabledReason}
                    onClick={e => {
                      e.stopPropagation();
                      onApplyLink(hit, 'root');
                    }}
                  >
                    <Link2 size={12} />
                    <span>{t('sideSearch.actionRootLink')}</span>
                  </button>

                  {!hit.isRootNode && (
                    <button
                      type="button"
                      className="side-search-action-btn"
                      disabled={nodeDisabled}
                      title={nodeDisabledReason}
                      onClick={e => {
                        e.stopPropagation();
                        onApplyLink(hit, 'node');
                      }}
                    >
                      <GitBranch size={12} />
                      <span>{t('sideSearch.actionNodeLink')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="side-search-action-btn primary"
                    title={t('sideSearch.actionOpenTitle')}
                    onClick={e => {
                      e.stopPropagation();
                      onOpenHit(hit);
                    }}
                  >
                    <ExternalLink size={12} />
                    <span>{t('sideSearch.actionOpen')}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
