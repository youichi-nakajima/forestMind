import type { Locale } from '../i18n/types';
import type { TaskPriorityValue, TaskStatusValue } from './forestTasks';

export type CanonicalAttributeKind = 'status' | 'priority' | 'dueDate';

export const ATTR_NAMES_BY_LOCALE: Record<Locale, Record<CanonicalAttributeKind, string>> = {
  ja: {
    status: 'ステータス',
    priority: '優先度',
    dueDate: '期限',
  },
  en: {
    status: 'Status',
    priority: 'Priority',
    dueDate: 'Due',
  },
};

export const STATUS_VALUES_BY_LOCALE: Record<Locale, Record<TaskStatusValue, string>> = {
  ja: {
    未着手: '未着手',
    進行中: '進行中',
    確認待ち: '確認待ち',
    完了: '完了',
  },
  en: {
    未着手: 'Todo',
    進行中: 'In Progress',
    確認待ち: 'Waiting',
    完了: 'Done',
  },
};

export const PRIORITY_VALUES_BY_LOCALE: Record<Locale, Record<TaskPriorityValue, string>> = {
  ja: {
    高: '高',
    中: '中',
    低: '低',
  },
  en: {
    高: 'High',
    中: 'Medium',
    低: 'Low',
  },
};

const STATUS_KEY_ALIASES = new Set(['ステータス', 'status']);
const PRIORITY_KEY_ALIASES = new Set(['優先度', 'priority']);
const DUE_DATE_KEY_ALIASES = new Set(['期限', 'due', 'due date', 'deadline']);

const STATUS_VALUE_ALIASES: Record<string, TaskStatusValue> = {
  未着手: '未着手',
  todo: '未着手',
  'to do': '未着手',
  'not started': '未着手',
  open: '未着手',
  進行中: '進行中',
  'in progress': '進行中',
  doing: '進行中',
  wip: '進行中',
  確認待ち: '確認待ち',
  waiting: '確認待ち',
  review: '確認待ち',
  'in review': '確認待ち',
  pending: '確認待ち',
  完了: '完了',
  done: '完了',
  completed: '完了',
  complete: '完了',
};

const PRIORITY_VALUE_ALIASES: Record<string, TaskPriorityValue> = {
  高: '高',
  high: '高',
  中: '中',
  medium: '中',
  med: '中',
  normal: '中',
  低: '低',
  low: '低',
};

const JA_KEYS = new Set(['ステータス', '優先度', '期限']);

/** Classifies a FreeMind attribute name into a canonical task attribute kind if recognized. */
export function classifyAttributeKey(name: string): CanonicalAttributeKind | null {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return null;
  if (STATUS_KEY_ALIASES.has(normalized)) return 'status';
  if (PRIORITY_KEY_ALIASES.has(normalized)) return 'priority';
  if (DUE_DATE_KEY_ALIASES.has(normalized)) return 'dueDate';
  return null;
}

/** Detects whether a recognized canonical attribute key uses Japanese or English naming. */
export function detectAttributeKeyLocale(name: string): Locale | null {
  const trimmed = name.trim();
  const kind = classifyAttributeKey(trimmed);
  if (!kind) return null;
  return JA_KEYS.has(trimmed) ? 'ja' : 'en';
}

/** Parses a status attribute value (JA or EN alias) into its canonical Japanese TaskStatusValue. */
export function parseCanonicalStatus(raw?: string): TaskStatusValue | undefined {
  if (!raw) return undefined;
  return STATUS_VALUE_ALIASES[raw.trim().toLowerCase()];
}

/** Parses a priority attribute value (JA or EN alias) into its canonical Japanese TaskPriorityValue. */
export function parseCanonicalPriority(raw?: string): TaskPriorityValue | undefined {
  if (!raw) return undefined;
  return PRIORITY_VALUE_ALIASES[raw.trim().toLowerCase()];
}

export function getLocalizedAttributeName(kind: CanonicalAttributeKind, locale: Locale): string {
  return ATTR_NAMES_BY_LOCALE[locale][kind];
}

export function getLocalizedStatusValue(status: TaskStatusValue, locale: Locale): string {
  return STATUS_VALUES_BY_LOCALE[locale][status];
}

export function getLocalizedPriorityValue(priority: TaskPriorityValue, locale: Locale): string {
  return PRIORITY_VALUES_BY_LOCALE[locale][priority];
}

/**
 * Translates a canonical status/priority value into `targetLocale`,
 * preserving custom/unknown values and due dates verbatim.
 */
export function translateAttributeValueForLocale(
  kind: CanonicalAttributeKind,
  rawValue: string,
  targetLocale: Locale
): string {
  if (kind === 'status') {
    const canonical = parseCanonicalStatus(rawValue);
    return canonical ? getLocalizedStatusValue(canonical, targetLocale) : rawValue;
  }
  if (kind === 'priority') {
    const canonical = parseCanonicalPriority(rawValue);
    return canonical ? getLocalizedPriorityValue(canonical, targetLocale) : rawValue;
  }
  return rawValue;
}

/** Returns true if two FreeMind attributes represent the same canonical kind/value or exact custom pair. */
export function areEquivalentAttributes(
  a: { name: string; value: string },
  b: { name: string; value: string }
): boolean {
  const kindA = classifyAttributeKey(a.name);
  const kindB = classifyAttributeKey(b.name);
  if (kindA && kindB) {
    if (kindA !== kindB) return false;
    if (kindA === 'status') {
      const valA = parseCanonicalStatus(a.value);
      const valB = parseCanonicalStatus(b.value);
      if (valA && valB) return valA === valB;
    } else if (kindA === 'priority') {
      const valA = parseCanonicalPriority(a.value);
      const valB = parseCanonicalPriority(b.value);
      if (valA && valB) return valA === valB;
    }
    return a.value.trim() === b.value.trim();
  }
  if (kindA || kindB) {
    return false;
  }
  return a.name === b.name && a.value === b.value;
}
