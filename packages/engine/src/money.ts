/**
 * Money — integer minor units (cents). No floating-point arithmetic ever
 * stores a monetary value; floats appear only inside formatMoney/parse for
 * presentation and are converted back to integers immediately.
 */

export class MoneyError extends Error {}

/** Currencies supported in v1 (one currency per profile). Minor units per ISO 4217. */
export const SUPPORTED_CURRENCIES = [
  'EUR', 'USD', 'GBP', 'CHF', 'JPY', 'PLN', 'SEK', 'NOK', 'DKK', 'CZK', 'UAH', 'TRY',
] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

const MINOR_UNITS: Record<string, number> = {
  EUR: 100, USD: 100, GBP: 100, CHF: 100, JPY: 0, PLN: 100,
  SEK: 100, NOK: 100, DKK: 100, CZK: 100, UAH: 100, TRY: 100,
};

export function isSupportedCurrency(code: string): code is CurrencyCode {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(code);
}

export function minorUnits(currency: string): number {
  return MINOR_UNITS[currency] ?? 100;
}

/** Guards every monetary value the engine produces or accepts. */
export function assertCents(cents: number): void {
  if (!Number.isSafeInteger(cents)) {
    throw new MoneyError(`Unsafe monetary value: ${cents}`);
  }
}

export function formatMoney(cents: number, currency: string, locale = 'en-US'): string {
  assertCents(cents);
  const mu = minorUnits(currency);
  const value = mu === 0 ? cents : cents / mu;
  const fractionDigits = mu === 0 ? 0 : new Intl.NumberFormat(locale, { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

/**
 * Parses a user-entered amount ('12.50', '12,50', '12', '12.5', '€12.50')
 * into integer cents for the given currency. Returns null for invalid input.
 */
export function parseAmountToCents(input: string, currency: string): number | null {
  const mu = minorUnits(currency);
  const cleaned = input.trim().replace(/[€$£\s]/g, '').replace(',', '.');
  const wholeUnitCurrency = mu === 0;
  const digits = wholeUnitCurrency ? 0 : Math.round(Math.log10(mu));
  const valid = wholeUnitCurrency
    ? /^\d+$/.test(cleaned)
    : new RegExp(`^\\d+(\\.\\d{1,${digits}})?$`).test(cleaned);
  if (!valid) return null;
  const [intPart, decPart = ''] = cleaned.split('.');
  if (wholeUnitCurrency) return Number.isSafeInteger(Number(intPart)) ? Number(intPart) : null;
  const dec = (decPart + '0'.repeat(digits)).slice(0, digits);
  const cents = Number(intPart) * mu + Number(dec || 0);
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Percentage of an amount in cents, rounded to the nearest cent. */
export function pctOf(cents: number, ratio: number): number {
  assertCents(cents);
  return Math.round(cents * ratio);
}
