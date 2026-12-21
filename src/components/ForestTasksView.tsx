import React, { useMemo, useState } from 'react';
import { useI18n } from '../i18n/context';
import type { MapTab } from '../hooks/useMindMap';
import type { ActiveForestFolderData, ForestFolderEntry } from '../types/workspace';
import {
  getLocalizedPriorityValue,
  getLocalizedStatusValue,
} from '../utils/bilingualAttributes';
import {
  EMPTY_FOREST_TASK_FILTER,
  extractForestTasks,
  filterAndSortForestTasks,
  formatDueDateRelativeLabel,
  parseDueDateYmd,
  summarizeForestTasks,
  TASK_PRIORITY_VALUES,
  TASK_STATUS_VALUES,
  type ForestTaskFilter,
  type ForestTaskItem,
  type TaskDueFilter,
  type TaskNodePatch,
  type TaskPriorityValue,
  type TaskSortBy,
  type TaskStatusValue,
  type TaskViewDisplayMode,
} from '../utils/forestTasks';
import { NODE_ICONS } from '../utils/quickStyle';
import { normalizeWorkspacePathKey } from '../utils/workspaceStorage';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckSquare,
  Columns3,
  FileText,
  Folder,
  Link as LinkIcon,
  List,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';

interface ForestTasksViewProps {
  tabs: MapTab[];
  activeForestFolder?: ActiveForestFolderData | null;
  scannedForestFolders?: ActiveForestFolderData[];
  forestFolders?: ForestFolderEntry[];
  isScanningForestFolder?: boolean;
  isScanningAllForestFolders?: boolean;
  onSelectForestFolder?: (folderPath: string) => void;
  onRescanAllForestFolders?: () => void;
  onClearActiveForestFolder?: () => void;
  onOpenTask: (task: ForestTaskItem) => void;
  onUpdateTask?: (task: ForestTaskItem, patch: TaskNodePatch) => Promise<boolean> | boolean;
}

const SCOPE_ALL_FOLDERS = '__all__';
const SCOPE_TABS_ONLY = '__tabs_only__';

const ICON_EMOJI_MAP = new Map(NODE_ICONS.map(ic => [ic.builtin, ic.emoji]));

export const ForestTasksView: React.FC<ForestTasksViewProps> = ({
  tabs,
  activeForestFolder = null,
  scannedForestFolders = [],
  forestFolders = [],
  isScanningForestFolder = false,
  isScanningAllForestFolders = false,
  onSelectForestFolder,
  onRescanAllForestFolders,
  onClearActiveForestFolder,
  onOpenTask,
  onUpdateTask,
}) => {
  const { t, locale } = useI18n();
  const [displayMode, setDisplayMode] = useState<TaskViewDisplayMode>('list');
  const [filter, setFilter] = useState<ForestTaskFilter>(EMPTY_FOREST_TASK_FILTER);
  const [folderScopeMode, setFolderScopeMode] = useState<'auto' | 'tabs-only'>('auto');
  const [draggingTaskKey, setDraggingTaskKey] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatusValue | null>(null);
  const [updatingTaskKey, setUpdatingTaskKey] = useState<string | null>(null);

  const effectiveTaskFolders = useMemo<readonly ActiveForestFolderData[]>(() => {
    if (folderScopeMode === 'tabs-only') return [];
    if (activeForestFolder) return [activeForestFolder];
    return scannedForestFolders;
  }, [folderScopeMode, activeForestFolder, scannedForestFolders]);

  const isScanningAnyFolder = isScanningForestFolder || isScanningAllForestFolders;

  const allTasks = useMemo(
    () => extractForestTasks(tabs, effectiveTaskFolders, undefined, locale),
    [tabs, effectiveTaskFolders, locale]
  );

  const summary = useMemo(() => summarizeForestTasks(allTasks), [allTasks]);

  const mapOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const task of allTasks) {
      if (!seen.has(task.mapKey)) {
        seen.set(task.mapKey, task.mapTitle);
      }
    }
    return Array.from(seen.entries())
      .map(([mapKey, mapTitle]) => ({ mapKey, mapTitle }))
      .sort((a, b) => a.mapTitle.localeCompare(b.mapTitle, locale));
  }, [allTasks, locale]);

  const effectiveMapKey =
    filter.mapKey !== 'all' && !mapOptions.some(m => m.mapKey === filter.mapKey)
      ? 'all'
      : filter.mapKey;

  const filteredTasks = useMemo(
    () => filterAndSortForestTasks(allTasks, { ...filter, mapKey: effectiveMapKey }),
    [allTasks, filter, effectiveMapKey]
  );

  const boardColumns = useMemo(() => {
    const buckets: Record<TaskStatusValue, ForestTaskItem[]> = {
      未着手: [],
      進行中: [],
      確認待ち: [],
      完了: [],
    };
    for (const task of filteredTasks) {
      buckets[task.boardColumn].push(task);
    }
    return buckets;
  }, [filteredTasks]);

  const hasActiveFilters =
    filter.query.trim() !== '' ||
    filter.incompleteOnly ||
    filter.status !== 'all' ||
    filter.priority !== 'all' ||
    filter.dueFilter !== 'all' ||
    effectiveMapKey !== 'all';

  const resetFilters = () => {
    setFilter(prev => ({
      ...EMPTY_FOREST_TASK_FILTER,
      sortBy: prev.sortBy,
    }));
  };

  const triggerUpdateTask = async (task: ForestTaskItem, patch: TaskNodePatch) => {
    if (!onUpdateTask) return;
    setUpdatingTaskKey(task.key);
    try {
      await onUpdateTask(task, patch);
    } finally {
      setUpdatingTaskKey(prev => (prev === task.key ? null : prev));
    }
  };

  const handleToggleStatusPill = (targetStatus: TaskStatusValue) => {
    setFilter(prev => {
      const nextStatus = prev.status === targetStatus ? 'all' : targetStatus;
      return {
        ...prev,
        status: nextStatus,
        incompleteOnly: nextStatus === '完了' ? false : prev.incompleteOnly,
      };
    });
  };

  const handleColumnDrop = (e: React.DragEvent<HTMLDivElement>, column: TaskStatusValue) => {
    e.preventDefault();
    setDragOverColumn(null);
    const key = draggingTaskKey || e.dataTransfer.getData('text/plain');
    setDraggingTaskKey(null);
    if (!key) return;
    const dragged = allTasks.find(t => t.key === key);
    if (!dragged || dragged.boardColumn === column) return;
    void triggerUpdateTask(dragged, { status: column });
  };

  const renderTaskIcons = (icons: readonly string[]) =>
    icons.slice(0, 3).map((builtin, idx) => (
      <span key={`${builtin}-${idx}`} className="forest-task-icon-emoji" title={builtin}>
        {ICON_EMOJI_MAP.get(builtin) ?? '🏷️'}
      </span>
    ));

  return (
    <div className="forest-tasks-shell">
      {/* Summary Strip */}
      <div className="forest-tasks-summary" role="region" aria-label={t('forestTasks.summaryAria')}>
        <button
          type="button"
          className={`forest-summary-pill ${filter.incompleteOnly && filter.status === 'all' ? 'active' : ''}`}
          aria-pressed={filter.incompleteOnly && filter.status === 'all'}
          onClick={() =>
            setFilter(prev => ({
              ...prev,
              incompleteOnly: !(prev.incompleteOnly && prev.status === 'all'),
              status: 'all',
            }))
          }
        >
          <span>{t('forestTasks.incomplete')}</span>
          <strong>{summary.incomplete}</strong>
        </button>

        <button
          type="button"
          className={`forest-summary-pill tone-sky ${filter.status === '進行中' ? 'active' : ''}`}
          aria-pressed={filter.status === '進行中'}
          onClick={() => handleToggleStatusPill('進行中')}
        >
          <span>{getLocalizedStatusValue('進行中', locale)}</span>
          <strong>{summary.inProgress}</strong>
        </button>

        <button
          type="button"
          className={`forest-summary-pill tone-amber ${filter.status === '確認待ち' ? 'active' : ''}`}
          aria-pressed={filter.status === '確認待ち'}
          onClick={() => handleToggleStatusPill('確認待ち')}
        >
          <span>{getLocalizedStatusValue('確認待ち', locale)}</span>
          <strong>{summary.waiting}</strong>
        </button>

        <button
          type="button"
          className={`forest-summary-pill tone-rose ${filter.priority === '高' ? 'active' : ''}`}
          aria-pressed={filter.priority === '高'}
          onClick={() =>
            setFilter(prev => ({
              ...prev,
              priority: prev.priority === '高' ? 'all' : '高',
            }))
          }
        >
          <span>
            {t('forestTasks.priorityLabel', {
              priority: getLocalizedPriorityValue('高', locale),
            })}
          </span>
          <strong>{summary.highPriorityIncomplete}</strong>
        </button>

        <button
          type="button"
          className={`forest-summary-pill ${summary.overdueIncomplete > 0 ? 'tone-rose' : ''} ${filter.dueFilter === 'overdue' ? 'active' : ''}`}
          aria-pressed={filter.dueFilter === 'overdue'}
          onClick={() =>
            setFilter(prev => ({
              ...prev,
              dueFilter: prev.dueFilter === 'overdue' ? 'all' : 'overdue',
              incompleteOnly: prev.dueFilter === 'overdue' ? prev.incompleteOnly : true,
            }))
          }
        >
          <AlertTriangle size={12} />
          <span>{t('forestTasks.overdue')}</span>
          <strong>{summary.overdueIncomplete}</strong>
        </button>

        <button
          type="button"
          className={`forest-summary-pill ${summary.dueTodayIncomplete > 0 ? 'tone-amber' : ''} ${filter.dueFilter === 'today' ? 'active' : ''}`}
          aria-pressed={filter.dueFilter === 'today'}
          onClick={() =>
            setFilter(prev => ({
              ...prev,
              dueFilter: prev.dueFilter === 'today' ? 'all' : 'today',
            }))
          }
        >
          <Calendar size={12} />
          <span>{t('forestTasks.dueToday')}</span>
          <strong>{summary.dueTodayIncomplete}</strong>
        </button>

        <button
          type="button"
          className={`forest-summary-pill tone-emerald ${filter.status === '完了' ? 'active' : ''}`}
          aria-pressed={filter.status === '完了'}
          onClick={() => handleToggleStatusPill('完了')}
        >
          <span>{t('forestTasks.completed')}</span>
          <strong>{summary.completed}</strong>
        </button>
      </div>

      {/* Controls & Filters */}
      <div className="forest-tasks-toolbar">
        <div className="forest-tasks-search-wrap">
          <Search size={14} className="forest-tasks-search-icon" />
          <input
            type="text"
            className="forest-tasks-search-input"
            aria-label={t('forestTasks.searchAria')}
            placeholder={t('forestTasks.searchPlaceholder')}
            value={filter.query}
            onChange={e => setFilter(prev => ({ ...prev, query: e.target.value }))}
          />
          {filter.query && (
            <button
              type="button"
              className="forest-tasks-search-clear"
              aria-label={t('forestTasks.searchClearAria')}
              onClick={() => setFilter(prev => ({ ...prev, query: '' }))}
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="forest-tasks-controls-group">
          <div
            className="forest-tasks-mode-toggle"
            role="group"
            aria-label={t('forestTasks.displayModeAria')}
          >
            <button
              type="button"
              className={`forest-tasks-mode-btn ${displayMode === 'list' ? 'active' : ''}`}
              aria-pressed={displayMode === 'list'}
              onClick={() => setDisplayMode('list')}
            >
              <List size={14} />
              <span>{t('forestTasks.listView')}</span>
            </button>
            <button
              type="button"
              className={`forest-tasks-mode-btn ${displayMode === 'board' ? 'active' : ''}`}
              aria-pressed={displayMode === 'board'}
              onClick={() => setDisplayMode('board')}
            >
              <Columns3 size={14} />
              <span>{t('forestTasks.boardView')}</span>
            </button>
          </div>

          <button
            type="button"
            className={`forest-tasks-toggle-btn ${filter.incompleteOnly ? 'active' : ''}`}
            aria-pressed={filter.incompleteOnly}
            onClick={() =>
              setFilter(prev => ({
                ...prev,
                incompleteOnly: !prev.incompleteOnly,
                status: !prev.incompleteOnly && prev.status === '完了' ? 'all' : prev.status,
              }))
            }
          >
            <CheckSquare size={14} />
            <span>{t('forestTasks.incompleteOnly')}</span>
          </button>

          <select
            className="forest-tasks-select"
            aria-label={t('forestTasks.priorityFilterAria')}
            value={filter.priority}
            onChange={e =>
              setFilter(prev => ({
                ...prev,
                priority: e.target.value as ForestTaskFilter['priority'],
              }))
            }
          >
            <option value="all">{t('forestTasks.priorityAll')}</option>
            {TASK_PRIORITY_VALUES.map(p => (
              <option key={p} value={p}>
                {t('forestTasks.priorityLabel', {
                  priority: getLocalizedPriorityValue(p, locale),
                })}
              </option>
            ))}
          </select>

          <select
            className="forest-tasks-select"
            aria-label={t('forestTasks.dueFilterAria')}
            value={filter.dueFilter}
            onChange={e =>
              setFilter(prev => ({
                ...prev,
                dueFilter: e.target.value as TaskDueFilter,
              }))
            }
          >
            <option value="all">{t('forestTasks.dueAll')}</option>
            <option value="overdue">{t('forestTasks.dueOverdue')}</option>
            <option value="today">{t('forestTasks.dueTodayOption')}</option>
            <option value="week">{t('forestTasks.dueWeek')}</option>
            <option value="hasDue">{t('forestTasks.dueHasDue')}</option>
          </select>

          <select
            className="forest-tasks-select"
            aria-label={t('forestTasks.mapFilterAria')}
            value={effectiveMapKey}
            onChange={e => setFilter(prev => ({ ...prev, mapKey: e.target.value }))}
          >
            <option value="all">
              {t('forestTasks.mapAll', { count: mapOptions.length })}
            </option>
            {mapOptions.map(m => (
              <option key={m.mapKey} value={m.mapKey}>
                {m.mapTitle}
              </option>
            ))}
          </select>

          <select
            className="forest-tasks-select"
            aria-label={t('forestTasks.sortAria')}
            value={filter.sortBy}
            onChange={e =>
              setFilter(prev => ({
                ...prev,
                sortBy: e.target.value as TaskSortBy,
              }))
            }
          >
            <option value="dueDate">{t('forestTasks.sortDueDate')}</option>
            <option value="priority">{t('forestTasks.sortPriority')}</option>
            <option value="modified">{t('forestTasks.sortModified')}</option>
            <option value="map">{t('forestTasks.sortMap')}</option>
          </select>

          {forestFolders.length > 0 ? (
            <div className="forest-tasks-folder-control">
              <select
                className="forest-tasks-select"
                aria-label={t('forestTasks.selectFolderAria')}
                value={
                  folderScopeMode === 'tabs-only'
                    ? SCOPE_TABS_ONLY
                    : activeForestFolder
                      ? activeForestFolder.folderPath
                      : SCOPE_ALL_FOLDERS
                }
                disabled={isScanningForestFolder}
                onChange={e => {
                  const val = e.target.value;
                  if (val === SCOPE_TABS_ONLY) {
                    setFolderScopeMode('tabs-only');
                  } else if (val === SCOPE_ALL_FOLDERS) {
                    setFolderScopeMode('auto');
                    onClearActiveForestFolder?.();
                  } else {
                    setFolderScopeMode('auto');
                    onSelectForestFolder?.(val);
                  }
                }}
              >
                <option value={SCOPE_ALL_FOLDERS}>
                  {t('forestTasks.allFoldersOption', { count: forestFolders.length })}
                </option>
                {forestFolders.map(folder => (
                  <option key={folder.folderPath} value={folder.folderPath}>
                    📁 {folder.name}
                  </option>
                ))}
                {activeForestFolder &&
                  !forestFolders.some(
                    f =>
                      normalizeWorkspacePathKey(f.folderPath) ===
                      normalizeWorkspacePathKey(activeForestFolder.folderPath)
                  ) && (
                    <option value={activeForestFolder.folderPath}>
                      📁 {activeForestFolder.name}
                    </option>
                  )}
                <option value={SCOPE_TABS_ONLY}>{t('forestTasks.openTabsOnlyOption')}</option>
              </select>
              {folderScopeMode !== 'tabs-only' &&
                (activeForestFolder ? onSelectForestFolder : onRescanAllForestFolders) && (
                  <button
                    type="button"
                    className="forest-tasks-rescan-btn"
                    aria-label={t('forestTasks.rescanFolderAria')}
                    title={t('forestTasks.rescanFolderAria')}
                    disabled={isScanningAnyFolder}
                    onClick={() => {
                      if (activeForestFolder) {
                        onSelectForestFolder?.(activeForestFolder.folderPath);
                      } else {
                        onRescanAllForestFolders?.();
                      }
                    }}
                  >
                    <RefreshCw size={13} className={isScanningAnyFolder ? 'spin' : ''} />
                  </button>
                )}
            </div>
          ) : activeForestFolder ? (
            <div className="forest-active-folder-pill">
              <Folder size={13} />
              <span>{t('forestTasks.activeFolderPill', { name: activeForestFolder.name })}</span>
              {onSelectForestFolder && (
                <button
                  type="button"
                  className="forest-folder-chip-action"
                  aria-label={t('forestTasks.rescanFolderAria')}
                  title={t('forestTasks.rescanFolderAria')}
                  disabled={isScanningForestFolder}
                  onClick={() => onSelectForestFolder(activeForestFolder.folderPath)}
                >
                  <RefreshCw size={12} className={isScanningForestFolder ? 'spin' : ''} />
                </button>
              )}
              {onClearActiveForestFolder && (
                <button
                  type="button"
                  className="forest-folder-chip-remove"
                  aria-label={t('forestTasks.unloadFolderAria')}
                  title={t('forestTasks.unloadFolderAria')}
                  onClick={onClearActiveForestFolder}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          ) : scannedForestFolders.length > 0 ? (
            folderScopeMode === 'auto' ? (
              <div className="forest-auto-discovery-pill">
                <Folder size={13} />
                <span>
                  {scannedForestFolders.length === 1
                    ? scannedForestFolders[0].source === 'same-folder'
                      ? t('forestTasks.autoSameFolderPill', {
                          name: scannedForestFolders[0].name,
                        })
                      : t('forestTasks.activeFolderPill', {
                          name: scannedForestFolders[0].name,
                        })
                    : t('forestTasks.autoMultipleFoldersPill', {
                        count: scannedForestFolders.length,
                      })}
                </span>
                {onRescanAllForestFolders && (
                  <button
                    type="button"
                    className="forest-folder-chip-action"
                    aria-label={t('forestTasks.rescanFolderAria')}
                    title={t('forestTasks.rescanFolderAria')}
                    disabled={isScanningAnyFolder}
                    onClick={onRescanAllForestFolders}
                  >
                    <RefreshCw size={12} className={isScanningAnyFolder ? 'spin' : ''} />
                  </button>
                )}
                <button
                  type="button"
                  className="forest-folder-chip-remove"
                  aria-label={t('forestTasks.openTabsOnlyOption')}
                  title={t('forestTasks.openTabsOnlyOption')}
                  onClick={() => setFolderScopeMode('tabs-only')}
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="forest-tasks-toggle-btn"
                onClick={() => setFolderScopeMode('auto')}
              >
                <Folder size={13} />
                <span>{t('forestTasks.openTabsOnlyOption')}</span>
              </button>
            )
          ) : null}

          {isScanningAnyFolder && (
            <span className="forest-discovery-loading-pill" role="status" aria-live="polite">
              <RefreshCw size={12} className="spin" />
              <span>{t('forestTasks.scanningFolders')}</span>
            </span>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              className="forest-tasks-reset-btn"
              onClick={resetFilters}
              title={t('forestTasks.resetFiltersTitle')}
            >
              <RotateCcw size={13} />
              <span>{t('forestTasks.resetFilters')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="forest-tasks-body">
        {allTasks.length === 0 && isScanningAnyFolder ? (
          <div className="forest-tasks-empty" role="status" aria-live="polite">
            <RefreshCw size={28} className="spin" />
            <h4>{t('forestTasks.scanningFolders')}</h4>
          </div>
        ) : allTasks.length === 0 ? (
          <div className="forest-tasks-empty">
            <CheckSquare size={32} />
            <h4>{t('forestTasks.emptyTitle')}</h4>
            <p>
              {t('forestTasks.emptyHintPrefix')}
              <code>Q</code> / <code>Ctrl+K</code>
              {t('forestTasks.emptyHintMiddle')}
              <strong>{t('forestTasks.emptyHintAttrs')}</strong>
              {t('forestTasks.emptyHintSuffix')}
            </p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="forest-tasks-empty">
            <Search size={30} />
            <h4>{t('forestTasks.noMatchTitle')}</h4>
            <p>{t('forestTasks.noMatchDesc')}</p>
            <button type="button" className="toolbar-btn" onClick={resetFilters}>
              {t('forestTasks.clearAllFilters')}
            </button>
          </div>
        ) : displayMode === 'list' ? (
          <div className="forest-tasks-list" role="list" aria-label={t('forestTasks.listAria')}>
            {filteredTasks.map(task => {
              const dueInputValue = parseDueDateYmd(task.dueDate)?.normalized ?? '';
              const isUpdating = updatingTaskKey === task.key;
              return (
                <div
                  key={task.key}
                  role="listitem"
                  className={`forest-task-row ${task.isCompleted ? 'completed' : ''} urgency-${task.dueUrgency}`}
                >
                  <button
                    type="button"
                    className={`forest-task-check-btn ${task.isCompleted ? 'checked' : ''}`}
                    disabled={!onUpdateTask || isUpdating}
                    aria-label={
                      task.isCompleted
                        ? t('forestTasks.markIncompleteAria', { title: task.nodeText })
                        : t('forestTasks.markCompleteAria', { title: task.nodeText })
                    }
                    title={
                      task.isCompleted
                        ? t('forestTasks.markIncompleteTitle')
                        : t('forestTasks.markCompleteTitle')
                    }
                    onClick={() => void triggerUpdateTask(task, { toggleComplete: true })}
                  >
                    {task.isCompleted && <Check size={13} />}
                  </button>

                  <div
                    className="forest-task-main"
                    onClick={() => onOpenTask(task)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenTask(task);
                      }
                    }}
                  >
                    <div className="forest-task-title-line">
                      {renderTaskIcons(task.icons)}
                      <span className="forest-task-title">{task.nodeText}</span>
                      {task.hasNote && (
                        <span
                          className="forest-task-meta-badge"
                          title={t('forestTasks.hasNoteTitle')}
                        >
                          <FileText size={11} />
                        </span>
                      )}
                      {task.hasLink && (
                        <span
                          className="forest-task-meta-badge"
                          title={t('forestTasks.hasLinkTitle')}
                        >
                          <LinkIcon size={11} />
                        </span>
                      )}
                    </div>

                    <div className="forest-task-subline">
                      <span
                        className={`forest-task-source-badge ${task.source}`}
                        title={
                          task.source === 'tab'
                            ? t('forestTasks.sourceTabTitle')
                            : task.filePath || t('forestTasks.sourceFolderTitle')
                        }
                      >
                        {task.source === 'tab' ? '🌲' : '📁'} {task.mapTitle}
                      </span>
                      {task.path && <span className="forest-task-path">{task.path}</span>}
                    </div>
                  </div>

                  <div className="forest-task-inline-controls">
                    <select
                      className={`forest-task-inline-select status-${task.boardColumn}`}
                      aria-label={t('forestTasks.statusSelectAria', { title: task.nodeText })}
                      disabled={!onUpdateTask || isUpdating}
                      value={task.status ?? ''}
                      onChange={e => {
                        const val = e.target.value as TaskStatusValue | '';
                        if (!val) return;
                        void triggerUpdateTask(task, { status: val });
                      }}
                    >
                      {!task.status && (
                        <option value="">{t('forestTasks.statusUnset')}</option>
                      )}
                      {TASK_STATUS_VALUES.map(st => (
                        <option key={st} value={st}>
                          {getLocalizedStatusValue(st, locale)}
                        </option>
                      ))}
                    </select>

                    <select
                      className={`forest-task-inline-select priority-${task.priority ?? 'none'}`}
                      aria-label={t('forestTasks.prioritySelectAria', { title: task.nodeText })}
                      disabled={!onUpdateTask || isUpdating}
                      value={task.priority ?? ''}
                      onChange={e => {
                        const val = e.target.value;
                        void triggerUpdateTask(task, {
                          priority: val ? (val as TaskPriorityValue) : null,
                        });
                      }}
                    >
                      <option value="">{t('forestTasks.priorityNone')}</option>
                      {TASK_PRIORITY_VALUES.map(p => (
                        <option key={p} value={p}>
                          {t('forestTasks.priorityLabel', {
                            priority: getLocalizedPriorityValue(p, locale),
                          })}
                        </option>
                      ))}
                    </select>

                    <div className="forest-task-due-cell">
                      <input
                        type="date"
                        className={`forest-task-due-input urgency-${task.dueUrgency}`}
                        aria-label={t('forestTasks.dueInputAria', { title: task.nodeText })}
                        disabled={!onUpdateTask || isUpdating}
                        value={dueInputValue}
                        onChange={e =>
                          void triggerUpdateTask(task, { dueDate: e.target.value || null })
                        }
                      />
                      {task.dueDate && (
                        <span className={`forest-task-due-label urgency-${task.dueUrgency}`}>
                          {formatDueDateRelativeLabel(
                            task.dueDate,
                            task.isCompleted,
                            undefined,
                            locale
                          )}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className="forest-task-open-btn"
                      title={t('forestTasks.openNodeTitle')}
                      aria-label={t('forestTasks.openNodeAria', { title: task.nodeText })}
                      onClick={() => onOpenTask(task)}
                    >
                      <span>{t('common.open')}</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            className="forest-tasks-board"
            role="region"
            aria-label={t('forestTasks.boardAria')}
          >
            {TASK_STATUS_VALUES.map(column => {
              const items = boardColumns[column];
              const isDropTarget = dragOverColumn === column;
              return (
                <div
                  key={column}
                  className={`forest-kanban-col status-${column} ${isDropTarget ? 'drag-over' : ''}`}
                  data-status-column={column}
                  onDragOver={e => {
                    e.preventDefault();
                    if (dragOverColumn !== column) {
                      setDragOverColumn(column);
                    }
                  }}
                  onDragLeave={e => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setDragOverColumn(prev => (prev === column ? null : prev));
                    }
                  }}
                  onDrop={e => handleColumnDrop(e, column)}
                >
                  <div className="forest-kanban-col-header">
                    <span className="forest-kanban-col-title">
                      {getLocalizedStatusValue(column, locale)}
                    </span>
                    <span className="forest-kanban-col-count">{items.length}</span>
                  </div>

                  <div className="forest-kanban-col-body">
                    {items.length === 0 ? (
                      <div className="forest-kanban-empty">
                        {t('forestTasks.kanbanEmpty')}
                      </div>
                    ) : (
                      items.map(task => {
                        const dueInputValue = parseDueDateYmd(task.dueDate)?.normalized ?? '';
                        const isUpdating = updatingTaskKey === task.key;
                        return (
                          <div
                            key={task.key}
                            draggable={Boolean(onUpdateTask)}
                            className={`forest-kanban-card ${task.isCompleted ? 'completed' : ''} urgency-${task.dueUrgency}`}
                            onDragStart={e => {
                              setDraggingTaskKey(task.key);
                              e.dataTransfer.setData('text/plain', task.key);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDraggingTaskKey(null);
                              setDragOverColumn(null);
                            }}
                          >
                            <div className="forest-kanban-card-top">
                              <button
                                type="button"
                                className={`forest-task-check-btn ${task.isCompleted ? 'checked' : ''}`}
                                disabled={!onUpdateTask || isUpdating}
                                aria-label={
                                  task.isCompleted
                                    ? t('forestTasks.markIncompleteAria', {
                                        title: task.nodeText,
                                      })
                                    : t('forestTasks.markCompleteAria', {
                                        title: task.nodeText,
                                      })
                                }
                                onClick={() =>
                                  void triggerUpdateTask(task, { toggleComplete: true })
                                }
                              >
                                {task.isCompleted && <Check size={12} />}
                              </button>

                              <div className="forest-kanban-badges">
                                {task.priority && (
                                  <span
                                    className={`forest-kanban-priority-badge priority-${task.priority}`}
                                  >
                                    {getLocalizedPriorityValue(task.priority, locale)}
                                  </span>
                                )}
                                {task.dueDate && (
                                  <span
                                    className={`forest-kanban-due-badge urgency-${task.dueUrgency}`}
                                  >
                                    {formatDueDateRelativeLabel(
                                      task.dueDate,
                                      task.isCompleted,
                                      undefined,
                                      locale
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div
                              className="forest-kanban-card-title"
                              role="button"
                              tabIndex={0}
                              onClick={() => onOpenTask(task)}
                              onKeyDown={e => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onOpenTask(task);
                                }
                              }}
                            >
                              {renderTaskIcons(task.icons)}
                              <span>{task.nodeText}</span>
                            </div>

                            <div className="forest-kanban-card-meta">
                              <span className={`forest-task-source-badge ${task.source}`}>
                                {task.source === 'tab' ? '🌲' : '📁'} {task.mapTitle}
                              </span>
                              {task.path && (
                                <span className="forest-task-path" title={task.path}>
                                  {task.path}
                                </span>
                              )}
                            </div>

                            <div className="forest-kanban-card-footer">
                              <select
                                className="forest-task-inline-select compact"
                                aria-label={t('forestTasks.statusSelectAria', {
                                  title: task.nodeText,
                                })}
                                disabled={!onUpdateTask || isUpdating}
                                value={task.boardColumn}
                                onChange={e =>
                                  void triggerUpdateTask(task, {
                                    status: e.target.value as TaskStatusValue,
                                  })
                                }
                              >
                                {TASK_STATUS_VALUES.map(st => (
                                  <option key={st} value={st}>
                                    {getLocalizedStatusValue(st, locale)}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="date"
                                className="forest-task-due-input compact"
                                aria-label={t('forestTasks.dueInputAria', {
                                  title: task.nodeText,
                                })}
                                disabled={!onUpdateTask || isUpdating}
                                value={dueInputValue}
                                onChange={e =>
                                  void triggerUpdateTask(task, { dueDate: e.target.value || null })
                                }
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
