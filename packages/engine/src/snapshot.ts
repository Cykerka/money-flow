/**
 * Snapshot aggregations — shared building blocks for Safe to Spend,
 * budgets, statistics and forecasts. All functions are pure.
 */

import { addDays, addMonths, daysBetween, endOfMonth, nextOccurrence, startOfMonth, toMonthlyAmount } from './dateUtils';
import type { FinancialSnapshot, Transaction } from './types';

/** Available balance: opening balances + income − expenses − net goal contributions.
 *  Goal deposits reduce spendable money; withdrawals return it. */
export function computeBalanceCents(s: FinancialSnapshot): number {
  let balance = s.accounts.reduce((sum, a) => sum + a.openingBalanceCents, 0);
  for (const tx of s.transactions) {
    if (tx.type === 'income') balance += tx.amountCents;
    else balance -= tx.amountCents;
  }
  for (const c of s.contributions) balance -= c.amountCents;
  return balance;
}

export function monthlyIncomeCents(s: FinancialSnapshot): number {
  return s.incomeSchedules
    .filter((sch) => sch.active)
    .reduce((sum, sch) => sum + toMonthlyAmount(sch.amountCents, sch.frequency), 0);
}

export interface NextIncome {
  date: string;
  amountCents: number;
  scheduleId: string;
}

/** Strictly after `asOf` (today's income is treated as already received). */
export function nextIncome(s: FinancialSnapshot, asOf: string): NextIncome | null {
  let best: NextIncome | null = null;
  for (const sch of s.incomeSchedules) {
    if (!sch.active) continue;
    const date = nextOccurrence(asOf, sch.nextDate, sch.frequency);
    if (!best || date < best.date || (date === best.date && sch.amountCents > best.amountCents)) {
      best = { date, amountCents: sch.amountCents, scheduleId: sch.id };
    }
  }
  return best;
}

/** Expense totals per category within [fromInclusive, toInclusive]. */
export function spentByCategory(s: FinancialSnapshot, fromInclusive: string, toInclusive: string): Record<string, number> {
  const result: Record<string, number> = {};
  for (const tx of s.transactions) {
    if (tx.type !== 'expense') continue;
    if (tx.occurredAt < fromInclusive || tx.occurredAt > toInclusive) continue;
    result[tx.categoryId] = (result[tx.categoryId] ?? 0) + tx.amountCents;
  }
  return result;
}

export function expensesBetween(s: FinancialSnapshot, fromInclusive: string, toInclusive: string): number {
  return s.transactions
    .filter((tx) => tx.type === 'expense' && tx.occurredAt >= fromInclusive && tx.occurredAt <= toInclusive)
    .reduce((sum, tx) => sum + tx.amountCents, 0);
}

export function incomeBetween(s: FinancialSnapshot, fromInclusive: string, toInclusive: string): number {
  return s.transactions
    .filter((tx) => tx.type === 'income' && tx.occurredAt >= fromInclusive && tx.occurredAt <= toInclusive)
    .reduce((sum, tx) => sum + tx.amountCents, 0);
}

/** Current month-to-date range (fixed UTC calendar months). */
export function monthRange(asOf: string): { start: string; endInclusive: string } {
  return { start: startOfMonth(asOf), endInclusive: endOfMonth(asOf) };
}

function hasAnyTransaction(s: FinancialSnapshot, fromInclusive: string, toInclusive: string): boolean {
  return s.transactions.some((tx) => tx.occurredAt >= fromInclusive && tx.occurredAt <= toInclusive);
}

/**
 * Average monthly expenses over the last `monthsWindow` FULL months (the
 * current, partial month is excluded). Requires at least 2 months with data,
 * otherwise returns null → callers must show "insufficient data", never invent a number.
 */
export function averageMonthlyExpenses(s: FinancialSnapshot, asOf: string, monthsWindow = 3): number | null {
  let total = 0;
  let countedMonths = 0;
  for (let i = 1; i <= monthsWindow; i++) {
    const start = startOfMonth(addMonths(asOf, -i));
    const end = addDays(startOfMonth(addMonths(asOf, -i + 1)), -1);
    if (hasAnyTransaction(s, start, end)) {
      total += expensesBetween(s, start, end);
      countedMonths += 1;
    }
  }
  if (countedMonths < 2) return null;
  return Math.round(total / countedMonths);
}

/**
 * Median monthly spend per category over the last `monthsWindow` full months.
 * Categories without history are absent from the result.
 */
export function medianCategorySpend(s: FinancialSnapshot, asOf: string, monthsWindow = 3): Record<string, number> {
  const byCategory: Record<string, number[]> = {};
  for (let i = 1; i <= monthsWindow; i++) {
    const start = startOfMonth(addMonths(asOf, -i));
    const end = addDays(startOfMonth(addMonths(asOf, -i + 1)), -1);
    const monthTotals = spentByCategory(s, start, end);
    for (const [categoryId, amount] of Object.entries(monthTotals)) {
      (byCategory[categoryId] ??= []).push(amount);
    }
  }
  const medians: Record<string, number> = {};
  for (const [categoryId, values] of Object.entries(byCategory)) {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    medians[categoryId] = sorted.length % 2 === 1 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }
  return medians;
}

/** Helper for tests/consumers: days from asOf to a future date, clamped at 0. */
export function daysUntil(asOf: string, date: string): number {
  return Math.max(daysBetween(asOf, date), 0);
}

export type { Transaction };
