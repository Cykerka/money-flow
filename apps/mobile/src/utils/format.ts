import { INTL_TAGS, type Locale } from '../i18n';
import { moneyDivisor } from '../i18n/currencies';

/**
 * Money formatting — engine minor units (integer) → localized currency string.
 * ru → «1 500,00 €», fr → «1 500,00 €», en → «€1,500.00».
 * Money is NEVER formatted from floats (spec: integer minor units everywhere).
 * JPY / KRW have 0 decimal digits (ISO 4217).
 */
export function formatMoney(amount: number, currency = 'EUR', locale: Locale = 'en'): string {
  const value = amount / moneyDivisor(currency);
  try {
    return value.toLocaleString(INTL_TAGS[locale] ?? 'en-US', {
      style: 'currency',
      currency,
    });
  } catch {
    return `${currency} ${value.toFixed(currencyDigitsSafe(currency))}`;
  }
}

function currencyDigitsSafe(code: string): number {
  try {
    return moneyDivisor(code) === 1 ? 0 : 2;
  } catch {
    return 2;
  }
}
