import type { MapTab } from '../hooks/useMindMap';
import type { Locale } from '../i18n/types';
import type { FreeMindAttribute, FreeMindMap, FreeMindNode } from '../types/freemind';
import type { ActiveForestFolderData } from '../types/workspace';
import {
  classifyAttributeKey,
  detectAttributeKeyLocale,
  getLocalizedAttributeName,
  getLocalizedPriorityValue,
  getLocalizedStatusValue,
  parseCanonicalPriority,
  parseCanonicalStatus,
  type CanonicalAttributeKind,
} from './bilingualAttributes';
import { getNodePlainText } from './treeUtils';
import { normalizeWorkspacePathKey } from './workspaceStorage';

export const TASK_STATUS_ATTR = 'ステータス';
export const TASK_PRIORITY_ATTR = '優先度';
export const TASK_DUE_DATE_ATTR = '期限';

export const TASK_STATUS_VALUES = ['未着手', '進行中', '確認待ち', '完了'] as const;
export type TaskStatusValue = (typeof TASK_STATUS_VALUES)[number];

export const TASK_PRIORITY_VALUES = ['高', '中', '低'] as const;
export type TaskPriorityValue = (typeof TASK_PRIORITY_VALUES)[number];

export type DueDateUrgency = 'overdue' | 'today' | 'soon' | 'upcoming' | 'none' | 'completed';
export type TaskViewDisplayMode = 'list' | 'board';
export type TaskSortBy = 'dueDate' | 'priority' | 'modified' | 'map';
export type TaskDueFilter = 'all' | 'overdue' | 'today' | 'week' | 'hasDue';

export interface ForestTaskItem {
  key: string;
  source: 'tab' | 'folder';
  tabId?: string;
  filePath?: string;
  relativePath?: string;
  mapKey: string;
  mapTitle: string;
  mapRef: FreeMindMap;
  nodeId: string;
  nodeText: string;
  path: string;
  status?: TaskStatusValue;
  boardColumn: TaskStatusValue;
  priority?: TaskPriorityValue;
  dueDate?: string;
  dueUrgency: DueDateUrgency;
  isCompleted: boolean;
  icons: string[];
  hasNote: boolean;
  hasLink: boolean;
  modifiedAt: number;
}

export interface ForestTaskFilter {
  query: string;
  incompleteOnly: boolean;
  status: 'all' | TaskStatusValue;
  priority: 'all' | TaskPriorityValue;
  dueFilter: TaskDueFilter;
  mapKey: string;
  sortBy: TaskSortBy;
}

export const EMPTY_FOREST_TASK_FILTER: ForestTaskFilter = {
  query: '',
  incompleteOnly: false,
  status: 'all',
  priority: 'all',
  dueFilter: 'all',
  mapKey: 'all',
  sortBy: 'dueDate',
};

export interface ForestTaskSummary {
  total: number;
  incomplete: number;
  todo: number;
  inProgress: number;
  waiting: number;
  completed: number;
  highPriorityIncomplete: number;
  overdueIncomplete: number;
  dueTodayIncomplete: number;
}

export interface TaskNodePatch {
  status?: TaskStatusValue | null;
  priority?: TaskPriorityValue | null;
  dueDate?: string | null;
  toggleComplete?: boolean;
}

const PRIORITY_RANK: Record<TaskPriorityValue, number> = {
  高: 0,
  中: 1,
  低: 2,
};

/** Formats a local calendar Date as YYYY-MM-DD without UTC timezone drift. */
export function formatLocalDateYmd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Adds `days` local calendar days to `baseDate` and returns YYYY-MM-DD. */
export function addDaysToLocalDate(baseDate: Date, days: number): string {
  const shifted = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + days);
  return formatLocalDateYmd(shifted);
}

/** Parses YYYY-MM-DD or YYYY/MM/DD into a validated calendar date and normalized YYYY-MM-DD string. */
export function parseDueDateYmd(
  raw?: string
): { year: number; month: number; day: number; normalized: string } | null {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }

  const normalized = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, normalized };
}

/** Returns local calendar day difference (dueDate - today), or null if invalid. */
export function getDueDateDayDiff(dueDate: string, todayDate: Date = new Date()): number | null {
  const parsed = parseDueDateYmd(dueDate);
  if (!parsed) return null;
  const dueUtc = Date.UTC(parsed.year, parsed.month - 1, parsed.day);
  const todayUtc = Date.UTC(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
  return Math.round((dueUtc - todayUtc) / 86_400_000);
}

/** Classifies due date urgency using local calendar days. */
export function getDueDateUrgency(
  dueDate: string | undefined,
  isCompleted: boolean,
  todayDate: Date = new Date()
): DueDateUrgency {
  if (!dueDate || !dueDate.trim()) return 'none';
  if (isCompleted) return 'completed';
  const diff = getDueDateDayDiff(dueDate, todayDate);
  if (diff === null) return 'none';
  if (diff < 0) return 'overdue';
  if (diff === 0) return 'today';
  if (diff <= 7) return 'soon';
  return 'upcoming';
}

/** Formats a due date with a compact relative hint (JA: 今日/明日/2日超過, EN: Today/Tomorrow/2d overdue). */
export function formatDueDateRelativeLabel(
  dueDate: string,
  isCompleted: boolean,
  todayDate: Date = new Date(),
  locale: Locale = 'ja'
): string {
  const parsed = parseDueDateYmd(dueDate);
  if (!parsed) return dueDate;
  if (isCompleted) return parsed.normalized;

  const diff = getDueDateDayDiff(parsed.normalized, todayDate);
  if (diff === null) return parsed.normalized;
  if (locale === 'en') {
    if (diff < 0) return `${parsed.normalized} (${Math.abs(diff)}d overdue)`;
    if (diff === 0) return `${parsed.normalized} (Today)`;
    if (diff === 1) return `${parsed.normalized} (Tomorrow)`;
    if (diff <= 7) return `${parsed.normalized} (in ${diff}d)`;
    return parsed.normalized;
  }
  if (diff < 0) return `${parsed.normalized} (${Math.abs(diff)}日超過)`;
  if (diff === 0) return `${parsed.normalized} (今日)`;
  if (diff === 1) return `${parsed.normalized} (明日)`;
  if (diff <= 7) return `${parsed.normalized} (あと${diff}日)`;
  return parsed.normalized;
}

function getAttrByKind(
  attributes: readonly FreeMindAttribute[],
  kind: CanonicalAttributeKind
): { name: string; value: string } | undefined {
  for (const attr of attributes) {
    if (classifyAttributeKey(attr.name) === kind) {
      const trimmed = attr.value.trim();
      if (trimmed.length > 0) {
        return { name: attr.name, value: trimmed };
      }
    }
  }
  return undefined;
}

/** Extracts attribute-tagged tasks from open tabs and one or more Forest Folders (tab wins on collision; duplicate paths across folders are skipped). */
export function extractForestTasks(
  tabs: MapTab[],
  forestFolders: ActiveForestFolderData | readonly ActiveForestFolderData[] | null,
  todayDate: Date = new Date(),
  locale: Locale = 'ja'
): ForestTaskItem[] {
  const untitledNode = locale === 'en' ? '(Untitled Node)' : '(無題ノード)';
  const untitledMap = locale === 'en' ? 'Untitled Map' : '無題マップ';
  const items: ForestTaskItem[] = [];
  const seenPathKeys = new Set<string>();
  const seenVirtualFolderKeys = new Set<string>();

  const collectMapTasks = (opts: {
    source: 'tab' | 'folder';
    tabId?: string;
    filePath?: string;
    relativePath?: string;
    mapKey: string;
    mapTitle: string;
    map: FreeMindMap;
    fallbackModifiedAt: number;
  }) => {
    const walk = (node: FreeMindNode, ancestors: string[]) => {
      const statusRaw = getAttrByKind(node.attributes, 'status')?.value;
      const priorityRaw = getAttrByKind(node.attributes, 'priority')?.value;
      const dueRaw = getAttrByKind(node.attributes, 'dueDate')?.value;

      const status = parseCanonicalStatus(statusRaw);
      const priority = parseCanonicalPriority(priorityRaw);
      const parsedDue = parseDueDateYmd(dueRaw);
      const dueDate = parsedDue?.normalized ?? dueRaw;

      const nodeText = getNodePlainText(node) || untitledNode;

      // Only attribute-tagged tasks (ステータス / 優先度 / 期限) are extracted; icon-only nodes are skipped.
      if (statusRaw !== undefined || priorityRaw !== undefined || dueRaw !== undefined) {
        const boardColumn: TaskStatusValue = status ?? '未着手';
        const isCompleted = status === '完了';
        const dueUrgency = getDueDateUrgency(dueDate, isCompleted, todayDate);
        const modifiedAt = node.modified ?? node.created ?? opts.fallbackModifiedAt;

        items.push({
          key: `${opts.mapKey}::${node.id}`,
          source: opts.source,
          tabId: opts.tabId,
          filePath: opts.filePath,
          relativePath: opts.relativePath,
          mapKey: opts.mapKey,
          mapTitle: opts.mapTitle,
          mapRef: opts.map,
          nodeId: node.id,
          nodeText,
          path: ancestors.join(' › '),
          status,
          boardColumn,
          priority,
          dueDate,
          dueUrgency,
          isCompleted,
          icons: node.icons.map(ic => ic.builtin),
          hasNote: Boolean(node.noteHtml && node.noteHtml.trim().length > 0),
          hasLink: Boolean(node.link && node.link.trim().length > 0),
          modifiedAt,
        });
      }

      const nextAncestors = [...ancestors, nodeText];
      for (const child of node.children) {
        walk(child, nextAncestors);
      }
    };

    walk(opts.map.root, []);
  };

  for (const tab of tabs) {
    if (tab.filePath) {
      seenPathKeys.add(normalizeWorkspacePathKey(tab.filePath));
    }
    const mapTitle = getNodePlainText(tab.map.root) || tab.title || untitledMap;
    collectMapTasks({
      source: 'tab',
      tabId: tab.id,
      filePath: tab.filePath,
      mapKey: `tab:${tab.id}`,
      mapTitle,
      map: tab.map,
      fallbackModifiedAt: 0,
    });
  }

  const folderList: readonly ActiveForestFolderData[] = !forestFolders
    ? []
    : Array.isArray(forestFolders)
      ? forestFolders
      : [forestFolders];

  for (const folder of folderList) {
    for (const fileItem of folder.files) {
      if (fileItem.filePath) {
        const normalizedPath = normalizeWorkspacePathKey(fileItem.filePath);
        if (seenPathKeys.has(normalizedPath)) {
          continue;
        }
        seenPathKeys.add(normalizedPath);
      } else {
        const virtualKey = `${folder.folderPath}::${fileItem.relativePath}/${fileItem.fileName}`;
        if (seenVirtualFolderKeys.has(virtualKey)) {
          continue;
        }
        seenVirtualFolderKeys.add(virtualKey);
      }

      const mapTitle =
        getNodePlainText(fileItem.map.root) || fileItem.fileName.replace(/\.mm$/i, '') || untitledMap;
      const pathKey = fileItem.filePath
        ? `file:${normalizeWorkspacePathKey(fileItem.filePath)}`
        : `folder:${fileItem.relativePath}/${fileItem.fileName}`;
      collectMapTasks({
        source: 'folder',
        filePath: fileItem.filePath,
        relativePath: fileItem.relativePath,
        mapKey: pathKey,
        mapTitle,
        map: fileItem.map,
        fallbackModifiedAt: fileItem.modifiedTimeMs ?? 0,
      });
    }
  }

  return items;
}

/** Summarizes task counts across status, priority, and due urgency. */
export function summarizeForestTasks(tasks: readonly ForestTaskItem[]): ForestTaskSummary {
  let todo = 0;
  let inProgress = 0;
  let waiting = 0;
  let completed = 0;
  let highPriorityIncomplete = 0;
  let overdueIncomplete = 0;
  let dueTodayIncomplete = 0;

  for (const task of tasks) {
    if (task.boardColumn === '完了') {
      completed++;
    } else {
      if (task.boardColumn === '未着手') todo++;
      else if (task.boardColumn === '進行中') inProgress++;
      else if (task.boardColumn === '確認待ち') waiting++;

      if (task.priority === '高') highPriorityIncomplete++;
      if (task.dueUrgency === 'overdue') overdueIncomplete++;
      else if (task.dueUrgency === 'today') dueTodayIncomplete++;
    }
  }

  return {
    total: tasks.length,
    incomplete: tasks.length - completed,
    todo,
    inProgress,
    waiting,
    completed,
    highPriorityIncomplete,
    overdueIncomplete,
    dueTodayIncomplete,
  };
}

function getSortableDueRank(dueDate: string | undefined): number {
  const parsed = parseDueDateYmd(dueDate);
  if (!parsed) return Number.POSITIVE_INFINITY;
  return Date.UTC(parsed.year, parsed.month - 1, parsed.day);
}

function getSortablePriorityRank(priority: TaskPriorityValue | undefined): number {
  return priority ? PRIORITY_RANK[priority] : 99;
}

/** Filters and sorts extracted forest tasks according to the active criteria. */
export function filterAndSortForestTasks(
  tasks: readonly ForestTaskItem[],
  filter: ForestTaskFilter,
  todayDate: Date = new Date()
): ForestTaskItem[] {
  const query = filter.query.trim().toLowerCase();

  const filtered = tasks.filter(task => {
    if (filter.incompleteOnly && task.isCompleted) {
      return false;
    }
    if (filter.status !== 'all' && task.boardColumn !== filter.status) {
      return false;
    }
    if (filter.priority !== 'all' && task.priority !== filter.priority) {
      return false;
    }
    if (filter.mapKey !== 'all' && task.mapKey !== filter.mapKey) {
      return false;
    }

    if (filter.dueFilter !== 'all') {
      if (!task.dueDate) return false;
      if (filter.dueFilter === 'overdue') {
        if (task.isCompleted) return false;
        const diff = getDueDateDayDiff(task.dueDate, todayDate);
        if (diff === null || diff >= 0) return false;
      } else if (filter.dueFilter === 'today') {
        if (task.isCompleted) return false;
        const diff = getDueDateDayDiff(task.dueDate, todayDate);
        if (diff !== 0) return false;
      } else if (filter.dueFilter === 'week') {
        if (task.isCompleted) return false;
        const diff = getDueDateDayDiff(task.dueDate, todayDate);
        if (diff === null || diff < 0 || diff > 7) return false;
      }
    }

    if (query) {
      const haystack = `${task.nodeText}\n${task.path}\n${task.mapTitle}\n${task.dueDate ?? ''}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (filter.sortBy === 'modified') {
      return b.modifiedAt - a.modifiedAt || a.key.localeCompare(b.key);
    }

    if (filter.sortBy === 'map') {
      const mapCmp = a.mapTitle.localeCompare(b.mapTitle, 'ja');
      if (mapCmp !== 0) return mapCmp;
      const priCmp = getSortablePriorityRank(a.priority) - getSortablePriorityRank(b.priority);
      if (priCmp !== 0) return priCmp;
      const dueCmp = getSortableDueRank(a.dueDate) - getSortableDueRank(b.dueDate);
      if (dueCmp !== 0) return dueCmp;
      return b.modifiedAt - a.modifiedAt;
    }

    // DueDate and Priority sorts both place incomplete tasks ahead of completed ones.
    if (a.isCompleted !== b.isCompleted) {
      return a.isCompleted ? 1 : -1;
    }

    if (filter.sortBy === 'priority') {
      const priCmp = getSortablePriorityRank(a.priority) - getSortablePriorityRank(b.priority);
      if (priCmp !== 0) return priCmp;
      const dueCmp = getSortableDueRank(a.dueDate) - getSortableDueRank(b.dueDate);
      if (dueCmp !== 0) return dueCmp;
      return b.modifiedAt - a.modifiedAt || a.mapTitle.localeCompare(b.mapTitle, 'ja');
    }

    // Default: dueDate
    const dueCmp = getSortableDueRank(a.dueDate) - getSortableDueRank(b.dueDate);
    if (dueCmp !== 0) return dueCmp;
    const priCmp = getSortablePriorityRank(a.priority) - getSortablePriorityRank(b.priority);
    if (priCmp !== 0) return priCmp;
    return b.modifiedAt - a.modifiedAt || a.mapTitle.localeCompare(b.mapTitle, 'ja');
  });

  return sorted;
}

function upsertOrRemoveAttributeByKind(
  attributes: FreeMindAttribute[],
  kind: CanonicalAttributeKind,
  nextValue: string | null,
  fallbackLocale: Locale,
  formatValue: (raw: string, targetLocale: Locale) => string = raw => raw
): { attributes: FreeMindAttribute[]; changed: boolean } {
  const matchingIndices: number[] = [];
  attributes.forEach((attr, idx) => {
    if (classifyAttributeKey(attr.name) === kind) {
      matchingIndices.push(idx);
    }
  });

  if (nextValue === null || !nextValue.trim()) {
    if (matchingIndices.length === 0) {
      return { attributes, changed: false };
    }
    return {
      attributes: attributes.filter(attr => classifyAttributeKey(attr.name) !== kind),
      changed: true,
    };
  }

  // Option A: preserve the existing attribute key & locale on the node if already present
  const existingName = matchingIndices.length > 0 ? attributes[matchingIndices[0]].name : undefined;
  const targetLocale: Locale =
    (existingName ? detectAttributeKeyLocale(existingName) : null) ?? fallbackLocale;
  const targetName = existingName ?? getLocalizedAttributeName(kind, targetLocale);
  const formattedValue = formatValue(nextValue.trim(), targetLocale);

  if (
    matchingIndices.length === 1 &&
    attributes[matchingIndices[0]].name === targetName &&
    attributes[matchingIndices[0]].value === formattedValue
  ) {
    return { attributes, changed: false };
  }

  if (matchingIndices.length > 0) {
    const next: FreeMindAttribute[] = [];
    let replaced = false;
    for (const attr of attributes) {
      if (classifyAttributeKey(attr.name) !== kind) {
        next.push(attr);
      } else if (!replaced) {
        next.push({ name: targetName, value: formattedValue });
        replaced = true;
      }
    }
    return { attributes: next, changed: true };
  }

  return {
    attributes: [...attributes, { name: targetName, value: formattedValue }],
    changed: true,
  };
}

/**
 * Applies a status / priority / dueDate / toggleComplete patch to a node while keeping button_ok synced.
 * Follows Option A: preserves an existing attribute's key & locale on the node, or writes in `locale` when adding new.
 */
export function applyTaskPatchToNode(
  node: FreeMindNode,
  patch: TaskNodePatch,
  locale: Locale = 'ja'
): boolean {
  let changed = false;
  let nextAttributes = node.attributes;

  const currentStatus = parseCanonicalStatus(getAttrByKind(node.attributes, 'status')?.value);
  const wasCompleted = currentStatus === '完了';

  let targetStatus: TaskStatusValue | null | undefined = patch.status;
  if (patch.toggleComplete) {
    targetStatus = wasCompleted ? '未着手' : '完了';
  }

  if (targetStatus !== undefined) {
    const res = upsertOrRemoveAttributeByKind(
      nextAttributes,
      'status',
      targetStatus,
      locale,
      (val, targetLocale) => {
        const canonical = parseCanonicalStatus(val);
        return canonical ? getLocalizedStatusValue(canonical, targetLocale) : val;
      }
    );
    if (res.changed) {
      nextAttributes = res.attributes;
      changed = true;
    }

    const willBeCompleted = targetStatus === '完了';
    const hasCheckIcon = node.icons.some(ic => ic.builtin === 'button_ok');
    if (willBeCompleted && !hasCheckIcon) {
      node.icons = [...node.icons, { builtin: 'button_ok' }];
      changed = true;
    } else if (!willBeCompleted && wasCompleted && hasCheckIcon) {
      node.icons = node.icons.filter(ic => ic.builtin !== 'button_ok');
      changed = true;
    }
  }

  if (patch.priority !== undefined) {
    const res = upsertOrRemoveAttributeByKind(
      nextAttributes,
      'priority',
      patch.priority,
      locale,
      (val, targetLocale) => {
        const canonical = parseCanonicalPriority(val);
        return canonical ? getLocalizedPriorityValue(canonical, targetLocale) : val;
      }
    );
    if (res.changed) {
      nextAttributes = res.attributes;
      changed = true;
    }
  }

  if (patch.dueDate !== undefined) {
    const normalizedDue = patch.dueDate
      ? (parseDueDateYmd(patch.dueDate)?.normalized ?? patch.dueDate.trim())
      : null;
    const res = upsertOrRemoveAttributeByKind(nextAttributes, 'dueDate', normalizedDue, locale);
    if (res.changed) {
      nextAttributes = res.attributes;
      changed = true;
    }
  }

  if (changed) {
    node.attributes = nextAttributes;
    node.modified = Date.now();
  }

  return changed;
}
