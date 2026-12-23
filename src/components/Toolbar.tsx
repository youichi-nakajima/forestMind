import React, { useEffect, useRef, useState } from 'react';
import {
  FolderOpen,
  Download,
  Plus,
  Undo2,
  Redo2,
  Search,
  ChevronUp,
  ChevronDown,
  ChevronsDown,
  ChevronsUp,
  HelpCircle,
  FileText,
  FolderSearch,
  PlayCircle,
  ArrowLeft,
  Sun,
  Moon,
  Image as ImageIcon,
  Palette,
  Filter,
  Focus,
  Clock,
  X,
  Network,
  BookmarkPlus,
} from 'lucide-react';
import { useI18n } from '../i18n/context';
import type { RecentFileEntry } from '../types/workspace';

interface ToolbarProps {
  isForestViewOpen?: boolean;
  onCloseForestView?: () => void;
  onOpenRelatedOverview?: () => void;
  onNewTab?: () => void;
  onSaveAsTemplate?: () => void;
  isDarkMode?: boolean;
  onToggleTheme?: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onImportXml: (xml: string) => void;
  onImportMarkdown: (md: string) => void;
  onImportItmz?: (bytes: Uint8Array, fileName: string) => void;
  onOpenFileDialog?: () => void;
  onSaveDirect?: () => void;
  activeFilePath?: string;
  onExportXml: () => void;
  onExportMarkdown: () => void;
  onExportSvg?: () => void;
  onExportPng?: () => void;
  onUnfoldAll: () => void;
  onFoldAll: () => void;
  onOpenHelp: () => void;
  onOpenAbout?: () => void;
  onOpenSearcher: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchResultCount: number;
  currentSearchIndex: number;
  onNextSearch: () => void;
  onPrevSearch: () => void;
  isPresentationActive?: boolean;
  onTogglePresentation?: () => void;
  isQuickPaletteOpen?: boolean;
  onToggleQuickPalette?: () => void;
  isFocused?: boolean;
  canFocusSelected?: boolean;
  onToggleFocus?: () => void;
  isFilterBarOpen?: boolean;
  activeFilterCount?: number;
  onToggleFilterBar?: () => void;
  recentFiles?: RecentFileEntry[];
  onOpenRecentFile?: (filePath: string) => void;
  onRemoveRecentFile?: (filePath: string) => void;
  onClearRecentFiles?: () => void;
}

function formatParentDir(filePath: string): string {
  const parts = filePath.split(/[\\/]/);
  if (parts.length <= 1) return '';
  parts.pop();
  const dir = parts.join('/');
  return dir.length > 42 ? `.../${parts.slice(-2).join('/')}` : dir;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  isForestViewOpen = false,
  onCloseForestView,
  onOpenRelatedOverview,
  onNewTab,
  onSaveAsTemplate,
  isDarkMode = false,
  onToggleTheme,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onImportXml,
  onImportMarkdown,
  onImportItmz,
  onOpenFileDialog,
  onSaveDirect,
  activeFilePath,
  onExportXml,
  onExportMarkdown,
  onExportSvg,
  onExportPng,
  onUnfoldAll,
  onFoldAll,
  onOpenHelp,
  onOpenAbout,
  onOpenSearcher,
  searchQuery,
  onSearchChange,
  searchResultCount,
  currentSearchIndex,
  onNextSearch,
  onPrevSearch,
  isPresentationActive = false,
  onTogglePresentation,
  isQuickPaletteOpen = false,
  onToggleQuickPalette,
  isFocused = false,
  canFocusSelected = false,
  onToggleFocus,
  isFilterBarOpen = false,
  activeFilterCount = 0,
  onToggleFilterBar,
  recentFiles = [],
  onOpenRecentFile,
  onRemoveRecentFile,
  onClearRecentFiles,
}) => {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const openDropdownRef = useRef<HTMLDivElement>(null);
  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showRecentMenu, setShowRecentMenu] = useState(false);

  useEffect(() => {
    if (!showExportMenu && !showRecentMenu) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        showExportMenu &&
        exportDropdownRef.current &&
        target &&
        !exportDropdownRef.current.contains(target)
      ) {
        setShowExportMenu(false);
      }
      if (
        showRecentMenu &&
        openDropdownRef.current &&
        target &&
        !openDropdownRef.current.contains(target)
      ) {
        setShowRecentMenu(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowExportMenu(false);
        setShowRecentMenu(false);
      }
    };

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showExportMenu, showRecentMenu]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileName = file.name.toLowerCase();
    const reader = new FileReader();
    if (fileName.endsWith('.itmz')) {
      reader.onload = ev => {
        const result = ev.target?.result;
        if (result instanceof ArrayBuffer) {
          onImportItmz?.(new Uint8Array(result), file.name);
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      reader.onload = ev => {
        const content = ev.target?.result as string;
        if (content) {
          if (fileName.endsWith('.md') || fileName.endsWith('.txt')) {
            onImportMarkdown(content);
          } else {
            onImportXml(content);
          }
        }
      };
      reader.readAsText(file);
    }
    e.target.value = '';
  };

  const renderBrandButton = (badgeLabel?: string, isForestBadge = false) => (
    <button
      type="button"
      className="toolbar-section app-brand app-brand-btn"
      title={t('about.title')}
      aria-label={t('about.title')}
      onClick={onOpenAbout}
    >
      <span className="brand-icon">🌲</span>
      <span className="brand-title">forestMind</span>
      {badgeLabel && (
        <span className={`brand-badge${isForestBadge ? ' forest-badge' : ''}`}>{badgeLabel}</span>
      )}
    </button>
  );

  const renderOpenControl = (openLabel: string, openTitle: string) => {
    const hasRecent = Boolean(onOpenRecentFile && recentFiles.length > 0);
    return (
      <div ref={openDropdownRef} className="open-dropdown-wrapper">
        <button
          type="button"
          className="toolbar-btn"
          title={openTitle}
          onClick={() => {
            setShowRecentMenu(false);
            setShowExportMenu(false);
            if (onOpenFileDialog) {
              onOpenFileDialog();
            } else {
              fileInputRef.current?.click();
            }
          }}
        >
          <FolderOpen size={16} />
          <span>{openLabel}</span>
        </button>

        {hasRecent && (
          <button
            type="button"
            className={`toolbar-btn icon-only open-recent-toggle-btn ${showRecentMenu ? 'active' : ''}`}
            title={t('toolbar.recentFiles')}
            aria-label={t('toolbar.recentFiles')}
            aria-expanded={showRecentMenu}
            onClick={() => {
              setShowRecentMenu(prev => !prev);
              setShowExportMenu(false);
            }}
          >
            <ChevronDown size={13} />
          </button>
        )}

        {showRecentMenu && hasRecent && (
          <div className="recent-files-menu" role="menu" aria-label={t('toolbar.recentFiles')}>
            <div className="recent-files-header">
              <span className="recent-files-heading">
                <Clock size={12} />
                <span>{t('toolbar.recentFiles')}</span>
              </span>
              {onClearRecentFiles && (
                <button
                  type="button"
                  className="recent-files-clear-btn"
                  onClick={() => {
                    onClearRecentFiles();
                    setShowRecentMenu(false);
                  }}
                >
                  {t('common.clear')}
                </button>
              )}
            </div>
            <div className="recent-files-list">
              {recentFiles.map(entry => {
                const parentDir = formatParentDir(entry.filePath);
                return (
                  <div key={entry.filePath} className="recent-file-row">
                    <button
                      type="button"
                      role="menuitem"
                      className="recent-file-item"
                      title={entry.filePath}
                      onClick={() => {
                        setShowRecentMenu(false);
                        onOpenRecentFile?.(entry.filePath);
                      }}
                    >
                      <strong className="recent-file-name">{entry.fileName}</strong>
                      {parentDir && <span className="recent-file-dir">{parentDir}</span>}
                    </button>
                    {onRemoveRecentFile && (
                      <button
                        type="button"
                        className="recent-file-remove-btn"
                        title={t('toolbar.removeFromRecent')}
                        aria-label={t('toolbar.removeItemFromRecent', { name: entry.fileName })}
                        onClick={e => {
                          e.stopPropagation();
                          onRemoveRecentFile(entry.filePath);
                        }}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // Mode A: Forest Overview Toolbar (森林ビュー専用ツールバー)
  // =========================================================================
  if (isForestViewOpen) {
    return (
      <header className="toolbar forest-toolbar">
        {renderBrandButton(t('toolbar.forestBadge'), true)}

        <div className="toolbar-divider" />

        {/* Forest-wide actions */}
        <div className="toolbar-group">
          {onNewTab && (
            <button
              className="toolbar-btn primary-action-btn"
              title={t('toolbar.newMapTitle')}
              onClick={onNewTab}
            >
              <Plus size={16} />
              <span>{t('toolbar.newMap')}</span>
            </button>
          )}

          <input
            type="file"
            ref={fileInputRef}
            accept=".mm,.xml,.md,.txt,.itmz"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          {renderOpenControl(
            t('toolbar.openFile'),
            t('toolbar.openFileForestTitle')
          )}

          <button
            className="toolbar-btn searcher-trigger-btn"
            title={t('toolbar.folderSearchTitle')}
            onClick={onOpenSearcher}
          >
            <FolderSearch size={15} className="searcher-btn-icon" />
            <span>{t('toolbar.folderSearch')}</span>
          </button>
        </div>

        <div className="toolbar-spacer" />

        {/* Back to Mindmap & Help */}
        <div className="toolbar-group">
          {onCloseForestView && (
            <button
              className="toolbar-btn secondary return-map-btn"
              title={t('toolbar.backToEditorTitle')}
              onClick={onCloseForestView}
            >
              <ArrowLeft size={16} />
              <span>{t('toolbar.backToEditor')}</span>
            </button>
          )}

          <div className="toolbar-divider" />

          <button
            className="toolbar-btn icon-only"
            title={t('common.shortcutGuide')}
            onClick={onOpenHelp}
          >
            <HelpCircle size={16} />
          </button>
          {onToggleTheme && (
            <button
              className="toolbar-btn icon-only"
              title={isDarkMode ? t('common.lightTheme') : t('common.darkTheme')}
              onClick={onToggleTheme}
            >
              {isDarkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          )}
        </div>
      </header>
    );
  }

  // =========================================================================
  // Mode B: Individual MindMap Toolbar (個別マインドマップ編集ツールバー)
  // =========================================================================
  return (
    <header className="toolbar">
      {renderBrandButton()}

      <div className="toolbar-divider" />

      {/* File I/O */}
      <div className="toolbar-group">
        <input
          type="file"
          ref={fileInputRef}
          accept=".mm,.xml,.md,.txt,.itmz"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        {renderOpenControl(t('common.open'), t('toolbar.openFileTitle'))}

        <div ref={exportDropdownRef} className="export-dropdown-wrapper">
          <button
            className="toolbar-btn"
            title={t('toolbar.saveMenuTitle')}
            onClick={() => {
              setShowExportMenu(prev => !prev);
              setShowRecentMenu(false);
            }}
          >
            <Download size={16} />
            <span>{t('toolbar.saveMenu')}</span>
          </button>
          {showExportMenu && (
            <div className="export-menu" onClick={() => setShowExportMenu(false)}>
              {onSaveDirect && (
                <button className="export-menu-item" onClick={onSaveDirect}>
                  <Download size={14} />
                  <div>
                    <strong>
                      {activeFilePath ? t('toolbar.saveOverwrite') : t('toolbar.saveToFile')}
                    </strong>
                    <p>
                      {activeFilePath
                        ? activeFilePath.split(/[\\/]/).pop()
                        : t('toolbar.chooseSaveDest')}
                    </p>
                  </div>
                </button>
              )}
              <button className="export-menu-item" onClick={onExportXml}>
                <Download size={14} />
                <div>
                  <strong>FreeMind (.mm)</strong>
                  <p>{t('toolbar.freemindDesc')}</p>
                </div>
              </button>
              <button className="export-menu-item" onClick={onExportMarkdown}>
                <FileText size={14} />
                <div>
                  <strong>Markdown (.md)</strong>
                  <p>{t('toolbar.markdownDesc')}</p>
                </div>
              </button>
              {onExportPng && (
                <button className="export-menu-item" onClick={onExportPng}>
                  <ImageIcon size={14} />
                  <div>
                    <strong>{t('toolbar.pngLabel')}</strong>
                    <p>{t('toolbar.pngDesc')}</p>
                  </div>
                </button>
              )}
              {onExportSvg && (
                <button className="export-menu-item" onClick={onExportSvg}>
                  <ImageIcon size={14} />
                  <div>
                    <strong>{t('toolbar.svgLabel')}</strong>
                    <p>{t('toolbar.svgDesc')}</p>
                  </div>
                </button>
              )}
              {onSaveAsTemplate && (
                <>
                  <div className="context-menu-divider" role="separator" />
                  <button className="export-menu-item" onClick={onSaveAsTemplate}>
                    <BookmarkPlus size={14} />
                    <div>
                      <strong>{t('toolbar.saveAsTemplate')}</strong>
                      <p>{t('toolbar.saveAsTemplateDesc')}</p>
                    </div>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="toolbar-divider" />

      {/* Fold / Unfold All & Focus */}
      <div className="toolbar-group">
        <button
          className="toolbar-btn icon-only"
          title={t('toolbar.unfoldAllTitle')}
          onClick={onUnfoldAll}
        >
          <ChevronsDown size={16} />
        </button>
        <button
          className="toolbar-btn icon-only"
          title={t('toolbar.foldAllTitle')}
          onClick={onFoldAll}
        >
          <ChevronsUp size={16} />
        </button>
        {onToggleFocus && (
          <button
            type="button"
            className={`toolbar-btn icon-only focus-trigger-btn ${isFocused ? 'active' : ''}`}
            disabled={!isFocused && !canFocusSelected}
            title={
              isFocused
                ? t('toolbar.focusExitTitle')
                : t('toolbar.focusBranchTitle')
            }
            aria-label={t('toolbar.focusAriaLabel')}
            onClick={onToggleFocus}
          >
            <Focus size={16} />
          </button>
        )}
      </div>

      <div className="toolbar-divider" />

      {/* Undo / Redo */}
      <div className="toolbar-group">
        <button
          className="toolbar-btn icon-only"
          title={t('toolbar.undoTitle')}
          disabled={!canUndo}
          onClick={onUndo}
        >
          <Undo2 size={16} />
        </button>
        <button
          className="toolbar-btn icon-only"
          title={t('toolbar.redoTitle')}
          disabled={!canRedo}
          onClick={onRedo}
        >
          <Redo2 size={16} />
        </button>
      </div>

      <div className="toolbar-divider" />

      {/* Quick Style Palette Toggle */}
      {onToggleQuickPalette && (
        <>
          <div className="toolbar-group">
            <button
              className={`toolbar-btn quick-palette-btn ${
                isQuickPaletteOpen ? 'active' : ''
              }`}
              title={t('toolbar.quickPaletteTitle')}
              onClick={onToggleQuickPalette}
            >
              <Palette size={15} />
              <span>{t('toolbar.quickPalette')}</span>
            </button>
          </div>
          <div className="toolbar-divider" />
        </>
      )}

      {/* Presentation Playback (Mindmap Growth Animation) */}
      {onTogglePresentation && (
        <div className="toolbar-group">
          <button
            className={`toolbar-btn presentation-trigger-btn ${
              isPresentationActive ? 'active' : ''
            }`}
            title={t('toolbar.presentationTitle')}
            onClick={onTogglePresentation}
          >
            <PlayCircle size={15} className="presentation-btn-icon" />
            <span>{t('toolbar.presentation')}</span>
          </button>
        </div>
      )}

      {!isForestViewOpen && onOpenRelatedOverview && (
        <div className="toolbar-group">
          <button
            type="button"
            className="toolbar-btn related-overview-btn"
            title={t('toolbar.relatedOverviewTitle')}
            onClick={onOpenRelatedOverview}
          >
            <Network size={15} />
            <span>{t('toolbar.relatedOverview')}</span>
          </button>
        </div>
      )}

      <div className="toolbar-divider" />

      {/* Search in Map */}
      <div className="toolbar-search-group">
        <Search size={14} className="search-icon" />
        <input
          ref={searchInputRef}
          type="text"
          className="toolbar-search-input"
          placeholder={t('toolbar.searchPlaceholder')}
          value={searchQuery}
          onChange={e => onSearchChange(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              if (e.shiftKey) {
                onPrevSearch();
              } else {
                onNextSearch();
              }
            }
          }}
        />
        {searchQuery && (
          <span className="search-match-count">
            {searchResultCount > 0
              ? `${currentSearchIndex + 1}/${searchResultCount}`
              : t('toolbar.noMatches')}
          </span>
        )}
        {searchResultCount > 0 && (
          <div className="search-nav-btns">
            <button
              className="search-nav-btn"
              onClick={onPrevSearch}
              title={t('toolbar.prevMatchTitle')}
            >
              <ChevronUp size={12} />
            </button>
            <button
              className="search-nav-btn"
              onClick={onNextSearch}
              title={t('toolbar.nextMatchTitle')}
            >
              <ChevronDown size={12} />
            </button>
          </div>
        )}
      </div>

      {/* Folder Search trigger icon on map toolbar */}
      <button
        className="toolbar-btn icon-only"
        title={t('toolbar.folderSearchTitle')}
        onClick={onOpenSearcher}
      >
        <FolderSearch size={16} />
      </button>

      {/* In-Map Filter Toggle */}
      {onToggleFilterBar && (
        <button
          type="button"
          className={`toolbar-btn filter-trigger-btn ${
            isFilterBarOpen || activeFilterCount > 0 ? 'active' : ''
          }`}
          title={t('toolbar.filterTitle')}
          aria-label={t('toolbar.filter')}
          onClick={onToggleFilterBar}
        >
          <Filter size={15} />
          <span>{t('toolbar.filter')}</span>
          {activeFilterCount > 0 && (
            <span className="toolbar-filter-badge">{activeFilterCount}</span>
          )}
        </button>
      )}

      <div className="toolbar-spacer" />

      {/* Help & Theme */}
      <div className="toolbar-group">
        <button
          className="toolbar-btn icon-only"
          title={t('common.shortcutGuide')}
          onClick={onOpenHelp}
        >
          <HelpCircle size={16} />
        </button>
        {onToggleTheme && (
          <button
            className="toolbar-btn icon-only"
            title={isDarkMode ? t('common.lightTheme') : t('common.darkTheme')}
            onClick={onToggleTheme}
          >
            {isDarkMode ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        )}
      </div>
    </header>
  );
};
