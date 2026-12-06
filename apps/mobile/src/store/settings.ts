import { create } from 'zustand';

import { CURRENCIES, type CurrencyCode } from '../i18n/currencies';
import { savePref } from '../utils/prefs';

interface SettingsState {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
}

/**
 * User settings (Phase 2 scaffold).
 * Currency switching re-denominates amounts — it does not convert.
 * Persistence (AsyncStorage) arrives with the settings screen (Phase 3).
 */
export const useSettingsStore = create<SettingsState>()((set) => ({
  currency: 'EUR',
  setCurrency: (code) => {
    if (CURRENCIES[code]) {
      set({ currency: code });
      savePref('currency', code);
    }
  },
}));
