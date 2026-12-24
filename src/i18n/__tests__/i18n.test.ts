import { createRequire } from 'node:module';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  LANGUAGE_STORAGE_KEY,
  loadLanguageSettingFromStorage,
  messagesEn,
  messagesJa,
  resolveLocale,
  sanitizeLanguageSetting,
  saveLanguageSettingToStorage,
  translate,
} from '../index';

const require = createRequire(import.meta.url);
const electronI18n = require('../../../electron/i18n.cjs') as {
  sanitizeLanguageSetting: (raw: unknown) => 'auto' | 'ja' | 'en';
  resolveLocale: (setting: string, systemLocale?: string) => 'ja' | 'en';
  t: (locale: 'ja' | 'en', key: string, params?: Record<string, string | number>) => string;
  MESSAGES: { ja: Record<string, string>; en: Record<string, string> };
};

describe('i18n infrastructure', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('maintains 100% key parity and non-empty strings between ja and en dictionaries', () => {
    const jaKeys = Object.keys(messagesJa).sort();
    const enKeys = Object.keys(messagesEn).sort();
    expect(enKeys).toEqual(jaKeys);

    for (const key of jaKeys as Array<keyof typeof messagesJa>) {
      expect(messagesJa[key].trim().length).toBeGreaterThan(0);
      expect(messagesEn[key].trim().length).toBeGreaterThan(0);
    }

    const eJaKeys = Object.keys(electronI18n.MESSAGES.ja).sort();
    const eEnKeys = Object.keys(electronI18n.MESSAGES.en).sort();
    expect(eEnKeys).toEqual(eJaKeys);
  });

  it('resolves locale accurately for auto, ja, and en settings', () => {
    expect(resolveLocale('auto', 'ja')).toBe('ja');
    expect(resolveLocale('auto', 'ja-JP')).toBe('ja');
    expect(resolveLocale('auto', 'ja_JP')).toBe('ja');
    expect(resolveLocale('auto', 'en-US')).toBe('en');
    expect(resolveLocale('auto', 'fr-FR')).toBe('en');
    expect(resolveLocale('ja', 'en-US')).toBe('ja');
    expect(resolveLocale('en', 'ja-JP')).toBe('en');
    expect(sanitizeLanguageSetting('INVALID')).toBe('auto');
    expect(sanitizeLanguageSetting(' EN ')).toBe('en');
  });

  it('interpolates parameters in frontend and electron translate helpers', () => {
    expect(translate('ja', 'about.languageAutoHint', { locale: '日本語' })).toBe(
      'OS / ブラウザの言語設定に従います（現在: 日本語）'
    );
    expect(translate('en', 'about.languageAutoHint', { locale: 'English' })).toBe(
      'Follows OS / browser language (current: English)'
    );

    expect(electronI18n.resolveLocale('auto', 'ja-JP')).toBe('ja');
    expect(electronI18n.resolveLocale('auto', 'en-GB')).toBe('en');
    expect(electronI18n.sanitizeLanguageSetting('bad')).toBe('auto');
    expect(electronI18n.t('en', 'dialog.unsavedMessage', { title: 'Plan' })).toBe(
      '"Plan" has unsaved changes.'
    );
    expect(electronI18n.t('ja', 'dialog.trashDetailBacklinks', { count: 3 })).toContain('3 件');
    expect(translate('ja', 'canvas.dropAsChildLabel')).toBe('➕ 子ノードとして移動');
    expect(translate('en', 'canvas.dropAsChildLabel')).toBe('➕ Move as child node');
  });

  it('persists language setting in localStorage with safe fallback', () => {
    expect(loadLanguageSettingFromStorage()).toBe('auto');
    saveLanguageSettingToStorage('en');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(loadLanguageSettingFromStorage()).toBe('en');

    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'unknown');
    expect(loadLanguageSettingFromStorage()).toBe('auto');
  });
});
