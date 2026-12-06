import { useI18nStore, LOCALES, type Locale } from '../i18n';

export const LOCALE_LABELS: Record<Locale, string> = { en: 'EN', ru: 'РУ', fr: 'FR' };

/** Native names shown in the language picker. */
export const LOCALE_NATIVE: Record<Locale, string> = {
  en: 'English',
  ru: 'Русский',
  fr: 'Français',
};

export { LOCALES };
export type { Locale };
