import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { I18nContext } from './context';
import {
  getBrowserLocale,
  loadLanguageSettingFromStorage,
  resolveLocale,
  sanitizeLanguageSetting,
  saveLanguageSettingToStorage,
  translate,
  type LanguageSetting,
  type MessageKey,
} from './index';

interface I18nProviderProps {
  children: React.ReactNode;
  initialSetting?: LanguageSetting;
  initialSystemLocale?: string;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({
  children,
  initialSetting,
  initialSystemLocale,
}) => {
  const [languageSetting, setLanguageSettingState] = useState<LanguageSetting>(() =>
    initialSetting !== undefined ? sanitizeLanguageSetting(initialSetting) : loadLanguageSettingFromStorage()
  );
  const [systemLocale, setSystemLocale] = useState<string>(() =>
    initialSystemLocale !== undefined ? initialSystemLocale : getBrowserLocale()
  );

  useEffect(() => {
    if (initialSetting !== undefined) return;
    const getLanguageSetting = window.electronAPI?.getLanguageSetting;
    if (!getLanguageSetting) return;

    let cancelled = false;
    getLanguageSetting()
      .then(payload => {
        if (cancelled || !payload) return;
        const safeSetting = sanitizeLanguageSetting(payload.setting);
        setLanguageSettingState(safeSetting);
        saveLanguageSettingToStorage(safeSetting);
        if (payload.systemLocale) {
          setSystemLocale(payload.systemLocale);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [initialSetting]);

  const locale = useMemo(
    () => resolveLocale(languageSetting, systemLocale),
    [languageSetting, systemLocale]
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const setLanguageSetting = useCallback((next: LanguageSetting) => {
    const safeNext = sanitizeLanguageSetting(next);
    setLanguageSettingState(safeNext);
    saveLanguageSettingToStorage(safeNext);
    void window.electronAPI?.setLanguageSetting?.(safeNext);
  }, []);

  const t = useCallback(
    (key: MessageKey, params?: Record<string, string | number>) => translate(locale, key, params),
    [locale]
  );

  const value = useMemo(
    () => ({
      languageSetting,
      locale,
      systemLocale,
      setLanguageSetting,
      t,
    }),
    [languageSetting, locale, systemLocale, setLanguageSetting, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};
