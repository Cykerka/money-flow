import { INTL_TAGS, type Locale } from '../i18n';
import { currencyDigits, moneyDivisor } from '../i18n/currencies';
import type { LocalGoal, LocalTransaction } from '../store/data';
import { todayISO } from './dates';

/** Available money: opening balance + income − expenses − money moved into goals. */
export function computeBalanceCents(
  transactions: LocalTransaction[],
  goals: LocalGoal[],
  openingBalanceCents = 0,
): number {
  let balance = openingBalanceCents;
  for (const tx of transactions) {
    balance += tx.type === 'income' ? tx.amountCents : -tx.amountCents;
  }
  for (const goal of goals) balance -= goal.savedCents;
  return balance;
}

export function totalSavedCents(goals: LocalGoal[]): number {
  return goals.reduce((sum, goal) => sum + goal.savedCents, 0);
}

export function currentMonthKey(): string {
  return todayISO().slice(0, 7);
}

export function monthTotals(
  transactions: LocalTransaction[],
  monthKey = currentMonthKey(),
): { incomeCents: number; expenseCents: number } {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const tx of transactions) {
    if (tx.occurredAt.slice(0, 7) !== monthKey) continue;
    if (tx.type === 'income') incomeCents += tx.amountCents;
    else expenseCents += tx.amountCents;
  }
  return { incomeCents, expenseCents };
}

export function spentByCategoryThisMonth(
  transactions: LocalTransaction[],
  monthKey = currentMonthKey(),
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const tx of transactions) {
    if (tx.type !== 'expense' || tx.occurredAt.slice(0, 7) !== monthKey) continue;
    result[tx.categoryId] = (result[tx.categoryId] ?? 0) + tx.amountCents;
  }
  return result;
}

export function totalLimitsCents(budgets: Record<string, number>): number {
  return Object.values(budgets).reduce((sum, value) => sum + value, 0);
}

/** Money still reserved by this month's limits (never negative). */
export function totalBudgetRemaining(
  transactions: LocalTransaction[],
  budgets: Record<string, number>,
): number {
  const spent = spentByCategoryThisMonth(transactions);
  return Object.entries(budgets).reduce(
    (sum, [categoryId, limit]) => sum + Math.max(0, limit - (spent[categoryId] ?? 0)),
    0,
  );
}

/** '12.50', '12,50' → integer minor units; rejects zero, negatives and junk. */
export function parseMoneyInput(raw: string, currency: string): number | null {
  const cleaned = raw.trim().replace(/\s/g, '').replace(/,/g, '.');
  const digits = currencyDigits(currency);
  const pattern = digits === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{1,${digits}})?$`);
  if (!pattern.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0) return null;
  const cents = Math.round(value * moneyDivisor(currency));
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

/** Like parseMoneyInput but accepts 0 (an opening balance may legitimately be zero). */
export function parseMoneyInputAllowZero(raw: string, currency: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const cleaned = trimmed.replace(/\s/g, '').replace(/,/g, '.');
  const digits = currencyDigits(currency);
  const pattern = digits === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{1,${digits}})?$`);
  if (!pattern.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  const cents = Math.round(value * moneyDivisor(currency));
  return Number.isSafeInteger(cents) && cents >= 0 ? cents : null;
}

export function formatDateLabel(iso: string, locale: Locale): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(INTL_TAGS[locale] ?? 'en-US', { day: 'numeric', month: 'short' });
}
