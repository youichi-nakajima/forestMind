import type { Locale } from '../i18n/types';
import type { MapTemplate } from '../types/template';
import { BUILTIN_TEMPLATES_EN } from './builtinTemplates.en';
import { BUILTIN_TEMPLATES_JA } from './builtinTemplates.ja';

export { BUILTIN_TEMPLATES_EN, BUILTIN_TEMPLATES_JA };

/** Default Japanese built-in templates preserved for backward compatibility. */
export const BUILTIN_TEMPLATES: readonly MapTemplate[] = BUILTIN_TEMPLATES_JA;

export function getBuiltinTemplates(locale: Locale = 'ja'): readonly MapTemplate[] {
  return locale === 'en' ? BUILTIN_TEMPLATES_EN : BUILTIN_TEMPLATES_JA;
}
