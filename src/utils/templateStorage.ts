import type { Locale } from '../i18n/types';
import {
  MAX_CUSTOM_TEMPLATES,
  MAX_TEMPLATE_USAGE_ENTRIES,
  type CustomTemplateRecord,
  type MapTemplate,
  type TemplateCategory,
  type TemplateUsageMap,
} from '../types/template';
import { resolveTemplateGroupInput } from './mapTemplates';

export const STORAGE_KEY_CUSTOM_TEMPLATES = 'forestmind_custom_templates_v1';
export const STORAGE_KEY_TEMPLATE_USAGE = 'forestmind_template_usage_v1';
export const MAX_TEMPLATE_XML_BYTES = 2 * 1024 * 1024;

const VALID_CATEGORIES = new Set<string>([
  'general',
  'project',
  'meeting',
  'thinking',
  'study',
  'custom',
]);

export function sanitizeCustomTemplates(raw: unknown): CustomTemplateRecord[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: CustomTemplateRecord[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<CustomTemplateRecord>;
    if (typeof rec.id !== 'string' || !rec.id.trim()) continue;
    if (typeof rec.name !== 'string' || !rec.name.trim()) continue;
    if (
      typeof rec.xml !== 'string' ||
      !rec.xml.trim() ||
      rec.xml.length > MAX_TEMPLATE_XML_BYTES
    ) {
      continue;
    }

    const id = rec.id.trim();
    if (seen.has(id)) continue;
    seen.add(id);

    const createdAt =
      typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt)
        ? rec.createdAt
        : Date.now();
    const updatedAt =
      typeof rec.updatedAt === 'number' && Number.isFinite(rec.updatedAt)
        ? rec.updatedAt
        : createdAt;

    const rawCategory =
      typeof rec.category === 'string' && VALID_CATEGORIES.has(rec.category)
        ? (rec.category as TemplateCategory)
        : undefined;
    const rawGroup = typeof rec.group === 'string' ? rec.group.trim() : '';
    const resolved = resolveTemplateGroupInput({
      category: rawCategory,
      group: rawGroup || undefined,
    });

    result.push({
      id,
      name: rec.name.trim(),
      description: typeof rec.description === 'string' ? rec.description.trim() : '',
      icon: typeof rec.icon === 'string' && rec.icon.trim() ? rec.icon.trim() : '⭐',
      ...(resolved.category !== 'custom' ? { category: resolved.category } : {}),
      ...(resolved.group ? { group: resolved.group } : {}),
      xml: rec.xml,
      createdAt,
      updatedAt,
    });

    if (result.length >= MAX_CUSTOM_TEMPLATES) break;
  }

  return result;
}

export function loadCustomTemplatesFromStorage(): CustomTemplateRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_TEMPLATES);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeCustomTemplates(parsed);
  } catch {
    return [];
  }
}

export function persistCustomTemplatesToStorage(templates: CustomTemplateRecord[]): boolean {
  try {
    const sanitized = sanitizeCustomTemplates(templates);
    localStorage.setItem(STORAGE_KEY_CUSTOM_TEMPLATES, JSON.stringify(sanitized));
    return true;
  } catch (err) {
    console.warn('Custom templates localStorage save error:', err);
    return false;
  }
}

export function upsertCustomTemplateInList(
  list: CustomTemplateRecord[],
  record: CustomTemplateRecord
): CustomTemplateRecord[] {
  const existing = sanitizeCustomTemplates(list);
  const filtered = existing.filter(item => item.id !== record.id);
  return sanitizeCustomTemplates([record, ...filtered]);
}

export function removeCustomTemplateFromList(
  list: CustomTemplateRecord[],
  id: string
): CustomTemplateRecord[] {
  const targetId = id.trim();
  if (!targetId) return sanitizeCustomTemplates(list);
  return sanitizeCustomTemplates(list).filter(item => item.id !== targetId);
}

export function customRecordToMapTemplate(
  record: CustomTemplateRecord,
  locale: Locale = 'ja'
): MapTemplate {
  const resolved = resolveTemplateGroupInput({
    category: record.category,
    group: record.group,
  });
  return {
    id: record.id,
    name: record.name,
    description:
      record.description ||
      (locale === 'en'
        ? 'Saved as a custom template.'
        : 'マイテンプレートとして保存されたマップです。'),
    category: resolved.category,
    ...(resolved.group ? { group: resolved.group } : {}),
    icon: record.icon || '⭐',
    isBuiltin: false,
    source: 'local',
    xml: record.xml,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function sanitizeTemplateUsageMap(raw: unknown): TemplateUsageMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const entries: Array<[string, number]> = [];
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const id = key.trim();
    if (!id) continue;
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      entries.push([id, val]);
    }
  }
  entries.sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(entries.slice(0, MAX_TEMPLATE_USAGE_ENTRIES));
}

export function loadTemplateUsageFromStorage(): TemplateUsageMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TEMPLATE_USAGE);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeTemplateUsageMap(parsed);
  } catch {
    return {};
  }
}

export function persistTemplateUsageToStorage(usage: TemplateUsageMap): boolean {
  try {
    const sanitized = sanitizeTemplateUsageMap(usage);
    localStorage.setItem(STORAGE_KEY_TEMPLATE_USAGE, JSON.stringify(sanitized));
    return true;
  } catch (err) {
    console.warn('Template usage localStorage save error:', err);
    return false;
  }
}

export function recordTemplateUsageInMap(
  usage: TemplateUsageMap,
  templateId: string,
  now: number = Date.now()
): TemplateUsageMap {
  const id = templateId.trim();
  if (!id) return sanitizeTemplateUsageMap(usage);
  return sanitizeTemplateUsageMap({
    ...usage,
    [id]: now,
  });
}
