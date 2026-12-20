import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/context';
import {
  BookmarkPlus,
  ChevronRight,
  Clipboard,
  Copy,
  CopyPlus,
  Focus,
  GitFork,
  GitMerge,
  Layers,
  LayoutTemplate,
  Link2,
  Palette,
  Pencil,
  Plus,
  Scissors,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';

export interface NodeContextMenuExtraItem {
  id: string;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  onSelect: () => void;
}

interface NodeContextMenuProps {
  x: number;
  y: number;
  nodeText: string;
  selectedCount: number;
  isTrueMapRoot: boolean;
  isFocusedRoot: boolean;
  canModifySelection?: boolean;
  hasChildren: boolean;
  isFolded: boolean;
  onAddChild: () => void;
  onAddSibling: () => void;
  onEditText: () => void;
  onToggleFold: () => void;
  onCopy: () => void;
  onCut: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onCopyNodeLink: () => void;
  onToggleFocus: () => void;
  onOpenQuickPalette: () => void;
  onOpenProperties: () => void;
  onSplitBranch?: () => void;
  onMergeMap?: () => void;
  onInsertTemplate?: () => void;
  onSaveNodeAsTemplate?: () => void;
  onTogglePortal?: () => void;
  isPortalExpanded?: boolean;
  onDelete: () => void;
  extraItems?: NodeContextMenuExtraItem[];
  onClose: () => void;
}

const FALLBACK_MENU_WIDTH = 252;
const FALLBACK_MENU_HEIGHT = 530;
const VIEWPORT_MARGIN = 8;

function clampMenuPosition(
  rawX: number,
  rawY: number,
  width: number,
  height: number
): { left: number; top: number } {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const clampedHeight = Math.min(height, Math.max(0, vh - VIEWPORT_MARGIN * 2));
  const maxLeft = Math.max(VIEWPORT_MARGIN, vw - width - VIEWPORT_MARGIN);
  const maxTop = Math.max(VIEWPORT_MARGIN, vh - clampedHeight - VIEWPORT_MARGIN);
  return {
    left: Math.max(VIEWPORT_MARGIN, Math.min(rawX, maxLeft)),
    top: Math.max(VIEWPORT_MARGIN, Math.min(rawY, maxTop)),
  };
}

export const NodeContextMenu: React.FC<NodeContextMenuProps> = ({
  x,
  y,
  nodeText,
  selectedCount,
  isTrueMapRoot,
  isFocusedRoot,
  canModifySelection,
  hasChildren,
  isFolded,
  onAddChild,
  onAddSibling,
  onEditText,
  onToggleFold,
  onCopy,
  onCut,
  onPaste,
  onDuplicate,
  onCopyNodeLink,
  onToggleFocus,
  onOpenQuickPalette,
  onOpenProperties,
  onSplitBranch,
  onMergeMap,
  onInsertTemplate,
  onSaveNodeAsTemplate,
  onTogglePortal,
  isPortalExpanded = false,
  onDelete,
  extraItems,
  onClose,
}) => {
  const { t } = useI18n();
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(() =>
    clampMenuPosition(x, y, FALLBACK_MENU_WIDTH, FALLBACK_MENU_HEIGHT)
  );

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = rect.width || FALLBACK_MENU_WIDTH;
    const height = rect.height || FALLBACK_MENU_HEIGHT;
    setPosition(clampMenuPosition(x, y, width, height));
  }, [x, y, hasChildren, extraItems?.length]);

  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    const handleDismiss = () => onClose();

    window.addEventListener('mousedown', handleMouseDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleDismiss);
    window.addEventListener('blur', handleDismiss);
    return () => {
      window.removeEventListener('mousedown', handleMouseDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleDismiss);
      window.removeEventListener('blur', handleDismiss);
    };
  }, [onClose]);

  const runAction = (fn: () => void) => {
    fn();
    onClose();
  };

  const allowModify = canModifySelection ?? !isTrueMapRoot;

  const headerLabel =
    selectedCount > 1
      ? t('contextMenu.multiSelected', { count: selectedCount })
      : nodeText || t('common.untitledNode');

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={t('contextMenu.ariaLabel')}
      className="node-context-menu"
      style={{ left: `${position.left}px`, top: `${position.top}px` }}
      onMouseDown={e => e.stopPropagation()}
      onWheel={e => e.stopPropagation()}
      onContextMenu={e => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div className="context-menu-header" title={headerLabel}>
        {headerLabel}
      </div>

      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        onClick={() => runAction(onAddChild)}
      >
        <Plus size={14} className="context-menu-icon" />
        <span className="context-menu-label">{t('contextMenu.addChild')}</span>
        <span className="context-menu-shortcut">Tab</span>
      </button>

      <button
        type="button"
        role="menuitem"
        disabled={isTrueMapRoot || isFocusedRoot}
        className="context-menu-item"
        onClick={() => runAction(onAddSibling)}
      >
        <Plus size={14} className="context-menu-icon" />
        <span className="context-menu-label">{t('contextMenu.addSibling')}</span>
        <span className="context-menu-shortcut">Enter</span>
      </button>

      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        onClick={() => runAction(onEditText)}
      >
        <Pencil size={14} className="context-menu-icon" />
        <span className="context-menu-label">{t('contextMenu.editText')}</span>
        <span className="context-menu-shortcut">F2</span>
      </button>

      {hasChildren && (
        <button
          type="button"
          role="menuitem"
          className="context-menu-item"
          onClick={() => runAction(onToggleFold)}
        >
          <ChevronRight size={14} className="context-menu-icon" />
          <span className="context-menu-label">
            {isFolded ? t('contextMenu.unfold') : t('contextMenu.fold')}
          </span>
          <span className="context-menu-shortcut">Space</span>
        </button>
      )}

      <div className="context-menu-divider" role="separator" />

      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        onClick={() => runAction(onCopy)}
      >
        <Copy size={14} className="context-menu-icon" />
        <span className="context-menu-label">{t('contextMenu.copy')}</span>
        <span className="context-menu-shortcut">Ctrl+C</span>
      </button>

      <button
        type="button"
        role="menuitem"
        disabled={!allowModify}
        className="context-menu-item"
        onClick={() => runAction(onCut)}
      >
        <Scissors size={14} className="context-menu-icon" />
        <span className="context-menu-label">{t('contextMenu.cut')}</span>
        <span className="context-menu-shortcut">Ctrl+X</span>
      </button>

      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        onClick={() => runAction(onPaste)}
      >
        <Clipboard size={14} className="context-menu-icon" />
        <span className="context-menu-label">{t('contextMenu.paste')}</span>
        <span className="context-menu-shortcut">Ctrl+V</span>
      </button>

      <button
        type="button"
        role="menuitem"
        disabled={!allowModify}
        className="context-menu-item"
        onClick={() => runAction(onDuplicate)}
      >
        <CopyPlus size={14} className="context-menu-icon" />
        <span className="context-menu-label">{t('contextMenu.duplicate')}</span>
        <span className="context-menu-shortcut">Ctrl+D</span>
      </button>

      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        onClick={() => runAction(onCopyNodeLink)}
      >
        <Link2 size={14} className="context-menu-icon" />
        <span className="context-menu-label">{t('contextMenu.copyNodeLink')}</span>
      </button>

      <div className="context-menu-divider" role="separator" />

      <button
        type="button"
        role="menuitem"
        disabled={isTrueMapRoot && !isFocusedRoot}
        className="context-menu-item"
        onClick={() => runAction(onToggleFocus)}
      >
        <Focus size={14} className="context-menu-icon" />
        <span className="context-menu-label">
          {isFocusedRoot ? t('contextMenu.unfocus') : t('contextMenu.focusBranch')}
        </span>
        <span className="context-menu-shortcut">
          {isFocusedRoot ? 'Esc' : 'Ctrl+Shift+F'}
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        onClick={() => runAction(onOpenQuickPalette)}
      >
        <Palette size={14} className="context-menu-icon" />
        <span className="context-menu-label">{t('contextMenu.quickStyle')}</span>
        <span className="context-menu-shortcut">Q</span>
      </button>

      <button
        type="button"
        role="menuitem"
        className="context-menu-item"
        onClick={() => runAction(onOpenProperties)}
      >
        <SlidersHorizontal size={14} className="context-menu-icon" />
        <span className="context-menu-label">{t('contextMenu.showProperties')}</span>
      </button>

      {(onSplitBranch || onMergeMap || onTogglePortal || onInsertTemplate || onSaveNodeAsTemplate) && (
        <>
          <div className="context-menu-divider" role="separator" />
          {onTogglePortal && (
            <button
              type="button"
              role="menuitem"
              className="context-menu-item"
              onClick={() => runAction(onTogglePortal)}
            >
              <Layers size={14} className="context-menu-icon" />
              <span className="context-menu-label">
                {isPortalExpanded ? t('contextMenu.closePortal') : t('contextMenu.expandPortal')}
              </span>
            </button>
          )}
          {onSplitBranch && (
            <button
              type="button"
              role="menuitem"
              disabled={isTrueMapRoot}
              className="context-menu-item"
              onClick={() => runAction(onSplitBranch)}
            >
              <GitFork size={14} className="context-menu-icon" />
              <span className="context-menu-label">{t('contextMenu.splitBranch')}</span>
            </button>
          )}
          {onMergeMap && (
            <button
              type="button"
              role="menuitem"
              className="context-menu-item"
              onClick={() => runAction(onMergeMap)}
            >
              <GitMerge size={14} className="context-menu-icon" />
              <span className="context-menu-label">{t('contextMenu.mergeMap')}</span>
            </button>
          )}
          {onInsertTemplate && (
            <button
              type="button"
              role="menuitem"
              className="context-menu-item"
              onClick={() => runAction(onInsertTemplate)}
            >
              <LayoutTemplate size={14} className="context-menu-icon" />
              <span className="context-menu-label">{t('contextMenu.insertTemplate')}</span>
            </button>
          )}
          {onSaveNodeAsTemplate && (
            <button
              type="button"
              role="menuitem"
              className="context-menu-item"
              onClick={() => runAction(onSaveNodeAsTemplate)}
            >
              <BookmarkPlus size={14} className="context-menu-icon" />
              <span className="context-menu-label">{t('contextMenu.saveAsTemplate')}</span>
            </button>
          )}
        </>
      )}

      {extraItems && extraItems.length > 0 && (
        <>
          <div className="context-menu-divider" role="separator" />
          {extraItems.map(item => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              className={`context-menu-item ${item.danger ? 'danger' : ''}`}
              onClick={() => runAction(item.onSelect)}
            >
              <span className="context-menu-label">{item.label}</span>
              {item.shortcut && (
                <span className="context-menu-shortcut">{item.shortcut}</span>
              )}
            </button>
          ))}
        </>
      )}

      <div className="context-menu-divider" role="separator" />

      <button
        type="button"
        role="menuitem"
        disabled={!allowModify}
        className="context-menu-item danger"
        onClick={() => runAction(onDelete)}
      >
        <Trash2 size={14} className="context-menu-icon" />
        <span className="context-menu-label">{t('contextMenu.delete')}</span>
        <span className="context-menu-shortcut">Del</span>
      </button>
    </div>
  );
};
