/**
 * Currency registry — user decision (2026-12-02):
 * EUR, USD, GBP, CNY, JPY, RUB, AMD + a practical extras set.
 * Amounts are stored as integer minor units (cents). JPY/KRW have no minor unit.
 * Switching currency re-denominates — it does NOT convert (the app never invents rates).
 */
export interface CurrencyInfo {
  code: string;
  symbol: string;
  digits: number;
  name: { en: string; ru: string; fr: string };
}

export const CURRENCIES: Record<string, CurrencyInfo> = {
  EUR: { code: 'EUR', symbol: '€', digits: 2, name: { en: 'Euro', ru: 'Евро', fr: 'Euro' } },
  USD: { code: 'USD', symbol: '$', digits: 2, name: { en: 'US Dollar', ru: 'Доллар США', fr: 'Dollar américain' } },
  GBP: { code: 'GBP', symbol: '£', digits: 2, name: { en: 'Pound Sterling', ru: 'Фунт стерлингов', fr: 'Livre sterling' } },
  CHF: { code: 'CHF', symbol: 'Fr', digits: 2, name: { en: 'Swiss Franc', ru: 'Швейцарский франк', fr: 'Franc suisse' } },
  CNY: { code: 'CNY', symbol: '¥', digits: 2, name: { en: 'Chinese Yuan', ru: 'Китайский юань', fr: 'Yuan chinois' } },
  JPY: { code: 'JPY', symbol: '¥', digits: 0, name: { en: 'Japanese Yen', ru: 'Японская иена', fr: 'Yen japonais' } },
  RUB: { code: 'RUB', symbol: '₽', digits: 2, name: { en: 'Russian Ruble', ru: 'Российский рубль', fr: 'Rouble russe' } },
  UAH: { code: 'UAH', symbol: '₴', digits: 2, name: { en: 'Hryvnia', ru: 'Гривна', fr: 'Hryvnia' } },
  PLN: { code: 'PLN', symbol: 'zł', digits: 2, name: { en: 'Złoty', ru: 'Злотый', fr: 'Złoty' } },
  CZK: { code: 'CZK', symbol: 'Kč', digits: 2, name: { en: 'Czech Koruna', ru: 'Чешская крона', fr: 'Couronne tchèque' } },
  TRY: { code: 'TRY', symbol: '₺', digits: 2, name: { en: 'Turkish Lira', ru: 'Турецкая лира', fr: 'Lire turque' } },
  AMD: { code: 'AMD', symbol: '֏', digits: 2, name: { en: 'Armenian Dram', ru: 'Армянский драм', fr: 'Dram arménien' } },
  AED: { code: 'AED', symbol: 'Dh', digits: 2, name: { en: 'UAE Dirham', ru: 'Дирхам ОАЭ', fr: 'Dirham des Émirats' } },
  KZT: { code: 'KZT', symbol: '₸', digits: 2, name: { en: 'Tenge', ru: 'Тенге', fr: 'Tenge' } },
  INR: { code: 'INR', symbol: '₹', digits: 2, name: { en: 'Indian Rupee', ru: 'Индийская рупия', fr: 'Roupie indienne' } },
  KRW: { code: 'KRW', symbol: '₩', digits: 0, name: { en: 'South Korean Won', ru: 'Вон Республики Корея', fr: 'Won coréen' } },
};

export const CURRENCY_ORDER = [
  'EUR', 'USD', 'GBP', 'CHF', 'CNY', 'JPY',
  'RUB', 'UAH', 'PLN', 'CZK', 'TRY', 'AMD',
  'AED', 'KZT', 'INR', 'KRW',
] as const;

export type CurrencyCode = (typeof CURRENCY_ORDER)[number];

export function currencyDigits(code: string): number {
  return CURRENCIES[code]?.digits ?? 2;
}

export function moneyDivisor(code: string): number {
  return Math.pow(10, currencyDigits(code));
}
