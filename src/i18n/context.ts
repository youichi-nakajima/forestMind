import { createContext, useContext } from 'react';
import { translate, type LanguageSetting, type Locale, type MessageKey } from './index';

export interface I18nContextValue {
  languageSetting: LanguageSetting;
  locale: Locale;
  systemLocale: string;
  setLanguageSetting: (next: LanguageSetting) => void;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
}

// Default to Japanese when rendered standalone without I18nProvider so tests remain deterministic.
const DEFAULT_CONTEXT_VALUE: I18nContextValue = {
  languageSetting: 'ja',
  locale: 'ja',
  systemLocale: 'ja-JP',
  setLanguageSetting: () => {},
  t: (key, params) => translate('ja', key, params),
};

export const I18nContext = createContext<I18nContextValue>(DEFAULT_CONTEXT_VALUE);

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
