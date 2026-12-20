import { messagesEn } from './messages.en';
import { messagesJa, type MessageKey } from './messages.ja';
import type { LanguageSetting, Locale } from './types';

export type { LanguageSetting, Locale, MessageKey };
export { messagesJa, messagesEn };

export const LANGUAGE_STORAGE_KEY = 'forestmind_language';

const MESSAGES_BY_LOCALE: Record<Locale, Record<MessageKey, string>> = {
  ja: messagesJa,
  en: messagesEn,
};

export function sanitizeLanguageSetting(raw: unknown): LanguageSetting {
  if (typeof raw !== 'string') return 'auto';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'ja' || normalized === 'en' || normalized === 'auto') {
    return normalized;
  }
  return 'auto';
}

export function getBrowserLocale(): string {
  if (typeof navigator === 'undefined') return 'en';
  return navigator.languages?.[0] || navigator.language || 'en';
}

export function resolveLocale(setting: LanguageSetting, systemLocale?: string): Locale {
  const safeSetting = sanitizeLanguageSetting(setting);
  if (safeSetting === 'ja' || safeSetting === 'en') {
    return safeSetting;
  }
  const sourceLocale = systemLocale ?? getBrowserLocale();
  return /^ja(?:[-_]|$)/i.test(String(sourceLocale || '').trim()) ? 'ja' : 'en';
}

export function loadLanguageSettingFromStorage(): LanguageSetting {
  if (typeof window === 'undefined') return 'auto';
  try {
    return sanitizeLanguageSetting(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return 'auto';
  }
}

export function saveLanguageSettingToStorage(setting: LanguageSetting): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, sanitizeLanguageSetting(setting));
  } catch {
    // Ignore storage quota/security errors
  }
}

export function translate(
  locale: Locale,
  key: MessageKey,
  params?: Record<string, string | number>
): string {
  const table = MESSAGES_BY_LOCALE[locale] ?? messagesJa;
  let template = table[key] ?? messagesJa[key] ?? key;
  if (params) {
    template = template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) =>
      Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
    );
  }
  return template;
}
