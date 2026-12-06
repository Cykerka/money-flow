import { useCallback } from 'react';
import { create } from 'zustand';
import { en, type TranslationKey } from './locales/en';
import { ru } from './locales/ru';
import { fr } from './locales/fr';
import { savePref } from '../utils/prefs';

export type Locale = 'en' | 'ru' | 'fr';

export const LOCALES: Locale[] = ['en', 'ru', 'fr'];

/** BCP-47 tags used for number/date formatting per app locale. */
export const INTL_TAGS: Record<Locale, string> = {
  en: 'en-US',
  ru: 'ru-RU',
  fr: 'fr-FR',
};

const DICTS: Record<Locale, Record<TranslationKey, string>> = { en, ru, fr };

function translate(locale: Locale, key: TranslationKey, params?: Record<string, string | number>): string {
  const dict = DICTS[locale] ?? DICTS.en;
  let s: string = dict[key] ?? en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      s = s.split(`{${k}}`).join(String(v));
    }
  }
  return s;
}

interface I18nState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

/**
 * i18n store (Phase 2 scaffold).
 * Default is English (spec v3). Persistence (AsyncStorage) lands with the
 * settings screen; for now the choice lives for the session.
 */
export const useI18nStore = create<I18nState>()((set) => ({
  locale: 'en',
  setLocale: (locale) => {
    set({ locale });
    savePref('locale', locale);
  },
}));

/** translate() bound to the store — use in non-component code. */
export function useT() {
  const locale = useI18nStore((s) => s.locale);
  return useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) => translate(locale, key, params),
    [locale],
  );
}

export { translate };
export type { TranslationKey };
