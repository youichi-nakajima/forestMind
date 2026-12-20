import type { Locale } from '../i18n/types';
import { parseFreeMindXml } from '../parser/freemindParser';
import type { FreeMindMap, FreeMindNode } from '../types/freemind';
import {
  PRESET_TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_LABELS_BY_LOCALE,
  TEMPLATE_METADATA_HOOK_NAME,
  type MapTemplate,
  type PresetTemplateCategory,
  type TemplateCategory,
  type TemplateUsageMap,
} from '../types/template';
import type { ForestFolderEntry } from '../types/workspace';
import { buildSplitMapFromBranch, countSubtreeNodes, remapSubtreeIds } from './branchOperations';
import { NODE_ICONS } from './quickStyle';
import { cleanupDanglingArrowLinks, cloneMindMap, getNodePlainText } from './treeUtils';
import { normalizeWorkspacePathKey } from './workspaceStorage';

export interface TemplatePlaceholderContext {
  now?: Date;
  title?: string;
  locale?: Locale;
}

export interface TemplatePreviewBranch {
  text: string;
  children: string[];
}

export interface TemplatePreviewSummary {
  nodeCount: number;
  rootText: string;
  branches: TemplatePreviewBranch[];
  hasPlaceholders: boolean;
  childCount: number;
}

const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'] as const;
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const PLACEHOLDER_DETECT_RE =
  /\{\{\s*(date|datetime|time|year|month|day|weekday|title)\s*\}\}/i;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatTemplateDateParts(
  now: Date,
  locale: Locale = 'ja'
): {
  date: string;
  time: string;
  datetime: string;
  year: string;
  month: string;
  day: string;
  weekday: string;
} {
  const year = String(now.getFullYear());
  const month = pad2(now.getMonth() + 1);
  const day = pad2(now.getDate());
  const hours = pad2(now.getHours());
  const minutes = pad2(now.getMinutes());
  const date = `${year}-${month}-${day}`;
  const time = `${hours}:${minutes}`;
  const datetime = `${date} ${time}`;
  const weekdays = locale === 'en' ? WEEKDAYS_EN : WEEKDAYS_JA;
  const weekday = weekdays[now.getDay()] ?? '';
  return { date, time, datetime, year, month, day, weekday };
}

export function expandTemplatePlaceholders(
  input: string,
  context: TemplatePlaceholderContext = {}
): string {
  if (!input) return input;
  const now = context.now ?? new Date();
  const parts = formatTemplateDateParts(now, context.locale ?? 'ja');
  const title = context.title ?? '';

  return input
    .replace(/\{\{\s*datetime\s*\}\}/gi, parts.datetime)
    .replace(/\{\{\s*date\s*\}\}/gi, parts.date)
    .replace(/\{\{\s*time\s*\}\}/gi, parts.time)
    .replace(/\{\{\s*year\s*\}\}/gi, parts.year)
    .replace(/\{\{\s*month\s*\}\}/gi, parts.month)
    .replace(/\{\{\s*day\s*\}\}/gi, parts.day)
    .replace(/\{\{\s*weekday\s*\}\}/gi, parts.weekday)
    .replace(/\{\{\s*title\s*\}\}/gi, title);
}

function nodeContainsPlaceholder(node: FreeMindNode): boolean {
  if (PLACEHOLDER_DETECT_RE.test(node.text || '')) return true;
  if (node.htmlContent && PLACEHOLDER_DETECT_RE.test(node.htmlContent)) return true;
  if (node.noteHtml && PLACEHOLDER_DETECT_RE.test(node.noteHtml)) return true;
  if (node.attributes.some(attr => PLACEHOLDER_DETECT_RE.test(attr.value || ''))) {
    return true;
  }
  return node.children.some(child => nodeContainsPlaceholder(child));
}

export function hasTemplatePlaceholders(map: FreeMindMap): boolean {
  return nodeContainsPlaceholder(map.root);
}

export function resolveTemplateMap(template: MapTemplate): FreeMindMap {
  if (template.map) {
    return cloneMindMap(template.map);
  }
  if (template.xml) {
    return parseFreeMindXml(template.xml);
  }
  throw new Error(`Template "${template.name}" has neither map nor xml.`);
}

function stripTemplateMetadataHooks(node: FreeMindNode) {
  if (node.hooks.length > 0) {
    node.hooks = node.hooks.filter(h => h.name !== TEMPLATE_METADATA_HOOK_NAME);
  }
  for (const child of node.children) {
    stripTemplateMetadataHooks(child);
  }
}

export function instantiateTemplateMap(
  template: MapTemplate,
  options: { titleOverride?: string; now?: Date; locale?: Locale } = {}
): FreeMindMap {
  const baseMap = resolveTemplateMap(template);
  const now = options.now ?? new Date();
  const baseMs = now.getTime();
  const trimmedOverride = options.titleOverride?.trim();
  const resolvedTitle = trimmedOverride || template.defaultTitle || template.name;

  const rootHasTitlePlaceholder =
    /\{\{\s*title\s*\}\}/i.test(baseMap.root.text || '') ||
    Boolean(baseMap.root.htmlContent && /\{\{\s*title\s*\}\}/i.test(baseMap.root.htmlContent));

  const { node: remappedRoot } = remapSubtreeIds(baseMap.root);
  const context: TemplatePlaceholderContext = {
    now,
    title: resolvedTitle,
    locale: options.locale ?? 'ja',
  };

  let visitIndex = 0;
  function transformNode(node: FreeMindNode) {
    node.text = expandTemplatePlaceholders(node.text, context);
    if (node.htmlContent) {
      node.htmlContent = expandTemplatePlaceholders(node.htmlContent, context);
    }
    if (node.noteHtml) {
      node.noteHtml = expandTemplatePlaceholders(node.noteHtml, context);
    }
    if (node.attributes.length > 0) {
      node.attributes = node.attributes.map(attr => ({
        ...attr,
        value: expandTemplatePlaceholders(attr.value, context),
      }));
    }
    const stamp = baseMs + visitIndex * 10;
    node.created = stamp;
    node.modified = stamp;
    visitIndex++;

    for (const child of node.children) {
      transformNode(child);
    }
  }

  transformNode(remappedRoot);

  if (trimmedOverride && !rootHasTitlePlaceholder) {
    remappedRoot.text = expandTemplatePlaceholders(trimmedOverride, context);
    remappedRoot.htmlContent = undefined;
  }

  cleanupDanglingArrowLinks(remappedRoot);
  stripTemplateMetadataHooks(remappedRoot);

  return {
    version: baseMap.version || '1.0.1',
    root: remappedRoot,
    ...(baseMap.extraAttributes ? { extraAttributes: { ...baseMap.extraAttributes } } : {}),
  };
}

export function summarizeTemplatePreview(
  template: MapTemplate,
  now: Date = new Date(),
  locale: Locale = 'ja'
): TemplatePreviewSummary {
  try {
    const map = resolveTemplateMap(template);
    const hasPlaceholders = hasTemplatePlaceholders(map);
    const defaultTitle = template.defaultTitle || template.name;
    const untitled = locale === 'en' ? '(Untitled)' : '(無題)';
    const context: TemplatePlaceholderContext = { now, title: defaultTitle, locale };

    const rawRootText = getNodePlainText(map.root) || template.name;
    const rootText = expandTemplatePlaceholders(rawRootText, context);
    const branches: TemplatePreviewBranch[] = map.root.children.slice(0, 6).map(branch => ({
      text: expandTemplatePlaceholders(getNodePlainText(branch) || untitled, context),
      children: branch.children
        .slice(0, 3)
        .map(grand => expandTemplatePlaceholders(getNodePlainText(grand) || untitled, context)),
    }));

    return {
      nodeCount: countSubtreeNodes(map.root),
      rootText,
      branches,
      hasPlaceholders,
      childCount: map.root.children.length,
    };
  } catch {
    return {
      nodeCount: 1,
      rootText: template.name,
      branches: [],
      hasPlaceholders: false,
      childCount: 0,
    };
  }
}

export function buildTemplateSourceMapFromNode(
  map: FreeMindMap,
  branchNode?: FreeMindNode | null
): FreeMindMap {
  if (branchNode && branchNode.id !== map.root.id) {
    return buildSplitMapFromBranch(branchNode, map.version || '1.0.1');
  }
  return cloneMindMap(map);
}

export function sanitizeTemplateFileBaseName(name: string): string {
  const withoutExt = String(name || '').replace(/\.mm$/i, '');
  let stripped = '';
  for (const ch of withoutExt) {
    const code = ch.charCodeAt(0);
    if (code <= 0x1f || '<>:"/\\|?*'.includes(ch)) {
      stripped += '_';
    } else {
      stripped += ch;
    }
  }
  const cleaned = stripped.trim().replace(/[. ]+$/, '');
  return cleaned || 'template';
}

export function isPresetTemplateCategory(value: unknown): value is PresetTemplateCategory {
  return (
    typeof value === 'string' &&
    (PRESET_TEMPLATE_CATEGORIES as readonly string[]).includes(value)
  );
}

export function resolveTemplateGroupInput(input: {
  category?: TemplateCategory;
  group?: string;
}): { category: TemplateCategory; group?: string } {
  const trimmedGroup = input.group?.trim();
  if (trimmedGroup) {
    const lowerGroup = trimmedGroup.toLowerCase();
    for (const preset of PRESET_TEMPLATE_CATEGORIES) {
      const jaLabel = TEMPLATE_CATEGORY_LABELS_BY_LOCALE.ja[preset];
      const enLabel = TEMPLATE_CATEGORY_LABELS_BY_LOCALE.en[preset];
      if (
        preset === lowerGroup ||
        jaLabel === trimmedGroup ||
        enLabel.toLowerCase() === lowerGroup
      ) {
        return { category: preset, group: undefined };
      }
    }
    return { category: 'custom', group: trimmedGroup };
  }
  if (isPresetTemplateCategory(input.category)) {
    return { category: input.category, group: undefined };
  }
  return { category: 'custom', group: undefined };
}

export function attachTemplateMetadataHook(
  map: FreeMindMap,
  meta: { icon?: string; description?: string; category?: TemplateCategory; group?: string }
): FreeMindMap {
  const cloned = cloneMindMap(map);
  const filteredHooks = cloned.root.hooks.filter(
    h => h.name !== TEMPLATE_METADATA_HOOK_NAME
  );
  const params: Record<string, string> = {};
  const icon = meta.icon?.trim();
  const description = meta.description?.trim();
  const resolvedGroup = resolveTemplateGroupInput({
    category: meta.category,
    group: meta.group,
  });
  if (icon) {
    params.ICON = icon;
  }
  if (description) {
    params.DESCRIPTION = description;
  }
  if (resolvedGroup.category !== 'custom') {
    params.CATEGORY = resolvedGroup.category;
  }
  if (resolvedGroup.group) {
    params.GROUP = resolvedGroup.group;
  }
  cloned.root.hooks =
    Object.keys(params).length > 0
      ? [...filteredHooks, { name: TEMPLATE_METADATA_HOOK_NAME, params }]
      : filteredHooks;
  return cloned;
}

export function extractTemplateMetadataFromMap(map: FreeMindMap): {
  icon: string;
  description: string;
  category: TemplateCategory;
  group?: string;
} {
  const hook = map.root.hooks.find(h => h.name === TEMPLATE_METADATA_HOOK_NAME);
  const hookIcon = hook?.params?.ICON?.trim();
  const hookDesc = hook?.params?.DESCRIPTION?.trim() || '';
  const hookCategory = hook?.params?.CATEGORY?.trim() as TemplateCategory | undefined;
  const hookGroup = hook?.params?.GROUP?.trim();

  const resolvedGroup = resolveTemplateGroupInput({
    category: hookCategory,
    group: hookGroup,
  });

  let icon = hookIcon;
  if (!icon && map.root.icons.length > 0) {
    const firstBuiltin = map.root.icons[0].builtin;
    icon = NODE_ICONS.find(ic => ic.builtin === firstBuiltin)?.emoji;
  }
  return {
    icon: icon || '🌲',
    description: hookDesc,
    category: resolvedGroup.category,
    ...(resolvedGroup.group ? { group: resolvedGroup.group } : {}),
  };
}

export function scannedFileToForestTemplate(
  file: {
    filePath: string;
    fileName: string;
    relativePath: string;
    xmlContent: string;
    modifiedTimeMs?: number;
  },
  forestFolder: Pick<ForestFolderEntry, 'folderPath' | 'name'>,
  locale: Locale = 'ja'
): MapTemplate | null {
  try {
    const parsed = parseFreeMindXml(file.xmlContent);
    const { icon, description, category, group } = extractTemplateMetadataFromMap(parsed);
    const baseName = file.fileName.replace(/\.mm$/i, '') || file.fileName;
    const folderRelPrefix =
      file.relativePath && file.relativePath !== '.'
        ? `[${file.relativePath}] `
        : '';
    const fallbackDesc =
      locale === 'en'
        ? `${forestFolder.name}/_templates template (.mm)`
        : `${forestFolder.name}/_templates のテンプレート (.mm)`;

    return {
      id: `forest_tpl:${normalizeWorkspacePathKey(file.filePath)}`,
      name: baseName,
      description: description ? `${folderRelPrefix}${description}` : `${folderRelPrefix}${fallbackDesc}`,
      category,
      ...(group ? { group } : {}),
      icon,
      isBuiltin: false,
      source: 'forest-folder',
      filePath: file.filePath,
      fileName: file.fileName,
      forestFolderPath: forestFolder.folderPath,
      forestFolderName: forestFolder.name,
      xml: file.xmlContent,
      updatedAt: file.modifiedTimeMs,
    };
  } catch (err) {
    console.warn(`Failed to parse template ${file.filePath}:`, err);
    return null;
  }
}

export function sortTemplatesByRecentUsage(
  templates: readonly MapTemplate[],
  usageMap: TemplateUsageMap
): MapTemplate[] {
  return templates
    .map((template, index) => {
      const rawTs = usageMap[template.id];
      const lastUsedAt =
        typeof rawTs === 'number' && Number.isFinite(rawTs) && rawTs > 0 ? rawTs : 0;
      return { template, index, lastUsedAt };
    })
    .sort((a, b) => {
      if (a.lastUsedAt !== b.lastUsedAt) {
        return b.lastUsedAt - a.lastUsedAt;
      }
      return a.index - b.index;
    })
    .map(entry => entry.template);
}

export function extractCustomGroupNames(templates: readonly MapTemplate[]): string[] {
  const seen = new Set<string>();
  const groups: string[] = [];
  for (const tpl of templates) {
    const group = tpl.group?.trim();
    if (group && !seen.has(group)) {
      seen.add(group);
      groups.push(group);
    }
  }
  return groups;
}

export function resolveDefaultTemplateForestFolder(params: {
  activeFilePath?: string;
  activeForestFolderPath?: string | null;
  forestFolders: ForestFolderEntry[];
}): ForestFolderEntry | null {
  const { activeFilePath, activeForestFolderPath, forestFolders } = params;
  if (forestFolders.length === 0) return null;

  if (activeFilePath && activeFilePath.trim()) {
    const fileKey = normalizeWorkspacePathKey(activeFilePath);
    let bestMatch: ForestFolderEntry | null = null;
    let bestLen = -1;
    for (const folder of forestFolders) {
      const folderKey = normalizeWorkspacePathKey(folder.folderPath).replace(/\/+$/, '');
      if (folderKey && fileKey.startsWith(`${folderKey}/`) && folderKey.length > bestLen) {
        bestMatch = folder;
        bestLen = folderKey.length;
      }
    }
    if (bestMatch) return bestMatch;
  }

  if (activeForestFolderPath) {
    const activeKey = normalizeWorkspacePathKey(activeForestFolderPath);
    const matched = forestFolders.find(
      f => normalizeWorkspacePathKey(f.folderPath) === activeKey
    );
    if (matched) return matched;
  }

  return forestFolders[0] ?? null;
}
