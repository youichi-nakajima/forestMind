import type { Locale } from '../i18n/types';
import type { FreeMindMap } from './freemind';

export type TemplateCategory =
  | 'general'
  | 'project'
  | 'meeting'
  | 'thinking'
  | 'study'
  | 'custom';

export type PresetTemplateCategory = Exclude<TemplateCategory, 'custom'>;

export const PRESET_TEMPLATE_CATEGORIES: readonly PresetTemplateCategory[] = [
  'project',
  'meeting',
  'thinking',
  'study',
  'general',
];

export type TemplateSource = 'builtin' | 'forest-folder' | 'local';
export type TemplateUsageMap = Record<string, number>;

export const MAX_CUSTOM_TEMPLATES = 50;
export const MAX_TEMPLATE_USAGE_ENTRIES = 200;
export const FOREST_TEMPLATES_DIR_NAME = '_templates';
export const TEMPLATE_METADATA_HOOK_NAME = 'forestMindTemplate';

export interface CustomTemplateRecord {
  id: string;
  name: string;
  description: string;
  icon: string;
  category?: TemplateCategory;
  group?: string;
  xml: string;
  createdAt: number;
  updatedAt: number;
}

export interface MapTemplate {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  /** User-defined custom group name when not mapped to a preset category. */
  group?: string;
  icon: string;
  isBuiltin: boolean;
  source?: TemplateSource;
  /** File path when loaded from `<forestFolder>/_templates/*.mm`. */
  filePath?: string;
  fileName?: string;
  forestFolderPath?: string;
  forestFolderName?: string;
  /** Default root title used when {{title}} is expanded and user leaves title blank. */
  defaultTitle?: string;
  /** FreeMind XML for custom templates. */
  xml?: string;
  /** Static FreeMindMap definition for built-in templates. */
  map?: FreeMindMap;
  createdAt?: number;
  updatedAt?: number;
}

export const TEMPLATE_CATEGORY_LABELS: Record<TemplateCategory, string> = {
  general: '基本',
  project: 'プロジェクト',
  meeting: 'ミーティング',
  thinking: '思考・分析',
  study: '学習',
  custom: 'マイテンプレート',
};

export const TEMPLATE_CATEGORY_LABELS_BY_LOCALE: Record<
  Locale,
  Record<TemplateCategory, string>
> = {
  ja: TEMPLATE_CATEGORY_LABELS,
  en: {
    general: 'General',
    project: 'Project',
    meeting: 'Meeting',
    thinking: 'Thinking',
    study: 'Study',
    custom: 'My Templates',
  },
};

export function getTemplateCategoryLabel(
  category: TemplateCategory,
  locale: Locale = 'ja'
): string {
  return TEMPLATE_CATEGORY_LABELS_BY_LOCALE[locale][category];
}

export const TEMPLATE_EMOJI_CHOICES: readonly string[] = [
  '⭐',
  '🌲',
  '📋',
  '📝',
  '🚀',
  '💡',
  '📚',
  '🔄',
  '🎯',
  '⚖️',
  '🧩',
  '📌',
];
