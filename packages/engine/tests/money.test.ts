import { describe, expect, it } from 'vitest';
import { formatMoney, parseAmountToCents, pctOf, minorUnits, isSupportedCurrency } from '../src/money';

describe('money', () => {
  it('formats cents as currency', () => {
    expect(formatMoney(123456, 'EUR')).toBe('€1,234.56');
    expect(formatMoney(0, 'JPY')).toBe('¥0');
    expect(formatMoney(100, 'EUR')).toBe('€1.00');
    expect(formatMoney(999, 'EUR')).toBe('€9.99');
  });

  it('knows minor units', () => {
    expect(minorUnits('JPY')).toBe(0);
    expect(minorUnits('EUR')).toBe(100);
    expect(isSupportedCurrency('EUR')).toBe(true);
    expect(isSupportedCurrency('ZZZ')).toBe(false);
  });

  it('parses user input to cents', () => {
    expect(parseAmountToCents('12.50', 'EUR')).toBe(1250);
    expect(parseAmountToCents('12,50', 'EUR')).toBe(1250);
    expect(parseAmountToCents('12.5', 'EUR')).toBe(1250);
    expect(parseAmountToCents('12', 'EUR')).toBe(1200);
    expect(parseAmountToCents('€12.50', 'EUR')).toBe(1250);
    expect(parseAmountToCents('1000', 'JPY')).toBe(1000);
  });

  it('rejects invalid input', () => {
    expect(parseAmountToCents('abc', 'EUR')).toBeNull();
    expect(parseAmountToCents('-5', 'EUR')).toBeNull();
    expect(parseAmountToCents('12.505', 'EUR')).toBeNull();
    expect(parseAmountToCents('', 'EUR')).toBeNull();
  });

  it('computes percentages safely', () => {
    expect(pctOf(200000, 0.1)).toBe(20000);
    expect(pctOf(999, 0.5)).toBe(500);
  });
});
