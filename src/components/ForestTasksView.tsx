import React, { useMemo, useState } from 'react';
import type { MapTab } from '../hooks/useMindMap';
import type { ActiveForestFolderData, ForestFolderEntry } from '../types/workspace';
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
  forestFolders?: ForestFolderEntry[];
  isScanningForestFolder?: boolean;
  onSelectForestFolder?: (folderPath: string) => void;
  onClearActiveForestFolder?: () => void;
  onOpenTask: (task: ForestTaskItem) => void;
  onUpdateTask?: (task: ForestTaskItem, patch: TaskNodePatch) => Promise<boolean> | boolean;
}

const ICON_EMOJI_MAP = new Map(NODE_ICONS.map(ic => [ic.builtin, ic.emoji]));

export const ForestTasksView: React.FC<ForestTasksViewProps> = ({
  tabs,
  activeForestFolder = null,
  forestFolders = [],
  isScanningForestFolder = false,
  onSelectForestFolder,
  onClearActiveForestFolder,
  onOpenTask,
  onUpdateTask,
}) => {
  const [displayMode, setDisplayMode] = useState<TaskViewDisplayMode>('list');
  const [filter, setFilter] = useState<ForestTaskFilter>(EMPTY_FOREST_TASK_FILTER);
  const [draggingTaskKey, setDraggingTaskKey] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatusValue | null>(null);
  const [updatingTaskKey, setUpdatingTaskKey] = useState<string | null>(null);

  const allTasks = useMemo(
    () => extractForestTasks(tabs, activeForestFolder),
    [tabs, activeForestFolder]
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
      .sort((a, b) => a.mapTitle.localeCompare(b.mapTitle, 'ja'));
  }, [allTasks]);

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
      <div className="forest-tasks-summary" role="region" aria-label="タスクサマリー">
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
          <span>未完了</span>
          <strong>{summary.incomplete}</strong>
        </button>

        <button
          type="button"
          className={`forest-summary-pill tone-sky ${filter.status === '進行中' ? 'active' : ''}`}
          aria-pressed={filter.status === '進行中'}
          onClick={() => handleToggleStatusPill('進行中')}
        >
          <span>進行中</span>
          <strong>{summary.inProgress}</strong>
        </button>

        <button
          type="button"
          className={`forest-summary-pill tone-amber ${filter.status === '確認待ち' ? 'active' : ''}`}
          aria-pressed={filter.status === '確認待ち'}
          onClick={() => handleToggleStatusPill('確認待ち')}
        >
          <span>確認待ち</span>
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
          <span>優先度: 高</span>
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
          <span>期限切れ</span>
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
          <span>今日まで</span>
          <strong>{summary.dueTodayIncomplete}</strong>
        </button>

        <button
          type="button"
          className={`forest-summary-pill tone-emerald ${filter.status === '完了' ? 'active' : ''}`}
          aria-pressed={filter.status === '完了'}
          onClick={() => handleToggleStatusPill('完了')}
        >
          <span>完了</span>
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
            aria-label="タスクを検索"
            placeholder="タスク・パス・マップ名・期限で絞り込み..."
            value={filter.query}
            onChange={e => setFilter(prev => ({ ...prev, query: e.target.value }))}
          />
          {filter.query && (
            <button
              type="button"
              className="forest-tasks-search-clear"
              aria-label="検索語をクリア"
              onClick={() => setFilter(prev => ({ ...prev, query: '' }))}
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="forest-tasks-controls-group">
          <div className="forest-tasks-mode-toggle" role="group" aria-label="表示形式切替">
            <button
              type="button"
              className={`forest-tasks-mode-btn ${displayMode === 'list' ? 'active' : ''}`}
              aria-pressed={displayMode === 'list'}
              onClick={() => setDisplayMode('list')}
            >
              <List size={14} />
              <span>リスト表示</span>
            </button>
            <button
              type="button"
              className={`forest-tasks-mode-btn ${displayMode === 'board' ? 'active' : ''}`}
              aria-pressed={displayMode === 'board'}
              onClick={() => setDisplayMode('board')}
            >
              <Columns3 size={14} />
              <span>ボード表示</span>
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
            <span>未完了のみ</span>
          </button>

          <select
            className="forest-tasks-select"
            aria-label="優先度フィルタ"
            value={filter.priority}
            onChange={e =>
              setFilter(prev => ({
                ...prev,
                priority: e.target.value as ForestTaskFilter['priority'],
              }))
            }
          >
            <option value="all">優先度: すべて</option>
            {TASK_PRIORITY_VALUES.map(p => (
              <option key={p} value={p}>
                優先度: {p}
              </option>
            ))}
          </select>

          <select
            className="forest-tasks-select"
            aria-label="期限フィルタ"
            value={filter.dueFilter}
            onChange={e =>
              setFilter(prev => ({
                ...prev,
                dueFilter: e.target.value as TaskDueFilter,
              }))
            }
          >
            <option value="all">期限: すべて</option>
            <option value="overdue">期限切れ</option>
            <option value="today">今日</option>
            <option value="week">7日以内</option>
            <option value="hasDue">期限あり</option>
          </select>

          <select
            className="forest-tasks-select"
            aria-label="マップフィルタ"
            value={effectiveMapKey}
            onChange={e => setFilter(prev => ({ ...prev, mapKey: e.target.value }))}
          >
            <option value="all">すべてのマップ ({mapOptions.length})</option>
            {mapOptions.map(m => (
              <option key={m.mapKey} value={m.mapKey}>
                {m.mapTitle}
              </option>
            ))}
          </select>

          <select
            className="forest-tasks-select"
            aria-label="並び替え"
            value={filter.sortBy}
            onChange={e =>
              setFilter(prev => ({
                ...prev,
                sortBy: e.target.value as TaskSortBy,
              }))
            }
          >
            <option value="dueDate">並び替え: 期限順</option>
            <option value="priority">並び替え: 優先度順</option>
            <option value="modified">並び替え: 更新日時順</option>
            <option value="map">並び替え: マップ順</option>
          </select>

          {activeForestFolder ? (
            <div className="forest-active-folder-pill">
              <Folder size={13} />
              <span>森: {activeForestFolder.name}</span>
              {onSelectForestFolder && (
                <button
                  type="button"
                  className="forest-folder-chip-action"
                  aria-label="森フォルダを再スキャン"
                  title="森フォルダを再スキャン"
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
                  aria-label="森フォルダの読み込みを解除"
                  title="森フォルダの読み込みを解除"
                  onClick={onClearActiveForestFolder}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          ) : (
            forestFolders.length > 0 &&
            onSelectForestFolder && (
              <select
                className="forest-tasks-select"
                aria-label="森フォルダを選択"
                value=""
                disabled={isScanningForestFolder}
                onChange={e => {
                  if (e.target.value) onSelectForestFolder(e.target.value);
                }}
              >
                <option value="">森フォルダを読み込む...</option>
                {forestFolders.map(folder => (
                  <option key={folder.folderPath} value={folder.folderPath}>
                    📁 {folder.name}
                  </option>
                ))}
              </select>
            )
          )}

          {hasActiveFilters && (
            <button
              type="button"
              className="forest-tasks-reset-btn"
              onClick={resetFilters}
              title="絞り込みをリセット"
            >
              <RotateCcw size={13} />
              <span>フィルタ解除</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="forest-tasks-body">
        {allTasks.length === 0 ? (
          <div className="forest-tasks-empty">
            <CheckSquare size={32} />
            <h4>集計対象のタスクがまだありません</h4>
            <p>
              ノードに <code>Q</code> / <code>Ctrl+K</code> またはプロパティパネルから
              <strong>「ステータス」「優先度」「期限」</strong>を付けると、開いているタブや森フォルダから自動でここに集約されます。
            </p>
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="forest-tasks-empty">
            <Search size={30} />
            <h4>条件に一致するタスクがありません</h4>
            <p>絞り込み条件を変更するか、フィルタを解除してください。</p>
            <button type="button" className="toolbar-btn" onClick={resetFilters}>
              フィルタをすべて解除
            </button>
          </div>
        ) : displayMode === 'list' ? (
          <div className="forest-tasks-list" role="list" aria-label="森横断タスクリスト">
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
                        ? `${task.nodeText} を未完了に戻す`
                        : `${task.nodeText} を完了にする`
                    }
                    title={task.isCompleted ? '未完了に戻す' : '完了にする'}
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
                        <span className="forest-task-meta-badge" title="ノートあり">
                          <FileText size={11} />
                        </span>
                      )}
                      {task.hasLink && (
                        <span className="forest-task-meta-badge" title="リンクあり">
                          <LinkIcon size={11} />
                        </span>
                      )}
                    </div>

                    <div className="forest-task-subline">
                      <span
                        className={`forest-task-source-badge ${task.source}`}
                        title={
                          task.source === 'tab'
                            ? '開いているタブ'
                            : task.filePath || '森フォルダ内の .mm ファイル（一覧から直接更新可）'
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
                      aria-label={`${task.nodeText} のステータス`}
                      disabled={!onUpdateTask || isUpdating}
                      value={task.status ?? ''}
                      onChange={e => {
                        const val = e.target.value as TaskStatusValue | '';
                        if (!val) return;
                        void triggerUpdateTask(task, { status: val });
                      }}
                    >
                      {!task.status && <option value="">ステータス未設定</option>}
                      {TASK_STATUS_VALUES.map(st => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    <select
                      className={`forest-task-inline-select priority-${task.priority ?? 'none'}`}
                      aria-label={`${task.nodeText} の優先度`}
                      disabled={!onUpdateTask || isUpdating}
                      value={task.priority ?? ''}
                      onChange={e => {
                        const val = e.target.value;
                        void triggerUpdateTask(task, {
                          priority: val ? (val as TaskPriorityValue) : null,
                        });
                      }}
                    >
                      <option value="">優先度: なし</option>
                      {TASK_PRIORITY_VALUES.map(p => (
                        <option key={p} value={p}>
                          優先度: {p}
                        </option>
                      ))}
                    </select>

                    <div className="forest-task-due-cell">
                      <input
                        type="date"
                        className={`forest-task-due-input urgency-${task.dueUrgency}`}
                        aria-label={`${task.nodeText} の期限`}
                        disabled={!onUpdateTask || isUpdating}
                        value={dueInputValue}
                        onChange={e =>
                          void triggerUpdateTask(task, { dueDate: e.target.value || null })
                        }
                      />
                      {task.dueDate && (
                        <span className={`forest-task-due-label urgency-${task.dueUrgency}`}>
                          {formatDueDateRelativeLabel(task.dueDate, task.isCompleted)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className="forest-task-open-btn"
                      title="このノードをマップで開く"
                      aria-label={`${task.nodeText} をマップで開く`}
                      onClick={() => onOpenTask(task)}
                    >
                      <span>開く</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="forest-tasks-board" role="region" aria-label="ステータス別カンバンボード">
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
                    <span className="forest-kanban-col-title">{column}</span>
                    <span className="forest-kanban-col-count">{items.length}</span>
                  </div>

                  <div className="forest-kanban-col-body">
                    {items.length === 0 ? (
                      <div className="forest-kanban-empty">ここへドラッグして移動</div>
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
                                    ? `${task.nodeText} を未完了に戻す`
                                    : `${task.nodeText} を完了にする`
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
                                    {task.priority}
                                  </span>
                                )}
                                {task.dueDate && (
                                  <span
                                    className={`forest-kanban-due-badge urgency-${task.dueUrgency}`}
                                  >
                                    {formatDueDateRelativeLabel(task.dueDate, task.isCompleted)}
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
                                aria-label={`${task.nodeText} のステータス`}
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
                                    {st}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="date"
                                className="forest-task-due-input compact"
                                aria-label={`${task.nodeText} の期限`}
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
