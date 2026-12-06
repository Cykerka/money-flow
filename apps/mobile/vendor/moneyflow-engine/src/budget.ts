/**
 * SMART BUDGET — automatic allocation of the monthly income (spec section 9)
 * and month-to-date budget status.
 *
 * Allocation order (always sums exactly to the income, every step explainable):
 *   1. fixed obligations (fixed expenses + subscriptions, monthly-normalized)
 *   2. emergency fund (configurable share, default 10%)
 *   3. savings goals — required rates from the Multiple Goals allocation
 *   4. categories — median of the last 3 full months of spending, capped by
 *      the remaining capacity
 *   5. free reserve — the remainder
 */

import { toMonthlyAmount } from './dateUtils';
import { allocateAcrossGoals } from './goals';
import { medianCategorySpend, monthRange, monthlyIncomeCents, spentByCategory } from './snapshot';
import type { FinancialSnapshot } from './types';

export interface BudgetStatusItem {
  categoryId: string;
  limitCents: number;
  spentCents: number;
  remainingCents: number;
  usagePct: number;
  status: 'unused' | 'ok' | 'warning' | 'over';
}

export function budgetStatus(s: FinancialSnapshot, asOf: string): BudgetStatusItem[] {
  const { start, endInclusive } = monthRange(asOf);
  const spent = spentByCategory(s, start, endInclusive);
  return s.budget.items
    .map((item) => {
      const spentCents = spent[item.categoryId] ?? 0;
      const remaining = item.limitCents - spentCents;
      const usagePct = item.limitCents > 0 ? Math.round((spentCents / item.limitCents) * 100) : spentCents > 0 ? 100 : 0;
      const status: BudgetStatusItem['status'] =
        spentCents > item.limitCents ? 'over' : usagePct >= 85 ? 'warning' : spentCents === 0 ? 'unused' : 'ok';
      return { categoryId: item.categoryId, limitCents: item.limitCents, spentCents, remainingCents: remaining, usagePct, status };
    })
    .sort((a, b) => a.categoryId.localeCompare(b.categoryId));
}

export interface SuggestedCategoryLimit {
  categoryId: string;
  limitCents: number;
  basis: 'history_median' | 'leftover';
}

export interface SuggestedBudget {
  incomeCents: number;
  fixedCents: number;
  emergencyCents: number;
  goalsCents: number;
  categories: SuggestedCategoryLimit[];
  freeReserveCents: number;
  /** Human-readable explanation of every step (spec: allocation must be explainable). */
  notes: string[];
}

export function fixedMonthlyCents(s: FinancialSnapshot): number {
  const fixed = s.fixedExpenses.reduce((sum, f) => sum + f.amountCents, 0);
  const subs = s.subscriptions
    .filter((sub) => sub.active)
    .reduce((sum, sub) => sum + (sub.period === 'monthly' ? sub.amountCents : sub.period === 'yearly' ? Math.round(sub.amountCents / 12) : toMonthlyAmount(sub.amountCents, 'weekly')), 0);
  return fixed + subs;
}

/** Monthly capacity for savings goals after fixed obligations and the emergency share. */
export function computeCapacity(s: FinancialSnapshot, asOf: string, emergencyPct = 0.1): number {
  const income = monthlyIncomeCents(s);
  const fixed = fixedMonthlyCents(s);
  const emergency = Math.round(income * emergencyPct);
  return Math.max(0, income - fixed - emergency);
}

export function suggestBudget(s: FinancialSnapshot, asOf: string, opts: { emergencyPct?: number } = {}): SuggestedBudget {
  const emergencyPct = opts.emergencyPct ?? 0.1;
  const notes: string[] = [];
  const income = monthlyIncomeCents(s);
  const fixed = fixedMonthlyCents(s);
  const emergency = Math.round(income * emergencyPct);
  const capacity = Math.max(0, income - fixed - emergency);

  notes.push(`Income: ${income} cents/month (active income schedules, monthly-normalized).`);
  notes.push(`Fixed obligations: ${fixed} cents (fixed expenses + active subscriptions).`);
  notes.push(`Emergency fund: ${emergency} cents (${Math.round(emergencyPct * 100)}% of income, adjustable).`);

  const allocation = allocateAcrossGoals(s, capacity, asOf);
  const goalsCents = allocation.allocations.reduce((sum, a) => sum + a.monthlyCents, 0);
  notes.push(
    allocation.deficitCents > 0
      ? `Goals require ${allocation.requiredTotalCents} but only ${goalsCents} fits; rates are scaled, some goals are at risk.`
      : `Goals funded at required rates: ${goalsCents}.`,
  );

  // Category limits: median of the last 3 full months, largest medians first,
  // capped by the remaining capacity; no history → no suggestion (user adds).
  let availableForCategories = Math.max(0, capacity - goalsCents);
  const medians = medianCategorySpend(s, asOf, 3);
  const expenseCategoryIds = new Set(s.categories.filter((c) => c.kind === 'expense').map((c) => c.id));
  const ranked = Object.entries(medians)
    .filter(([categoryId]) => expenseCategoryIds.has(categoryId) && !s.budget.items.some((i) => i.categoryId === categoryId))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const categories: SuggestedCategoryLimit[] = [];
  for (const [categoryId, median] of ranked) {
    if (availableForCategories <= 0) break;
    const limit = Math.min(median, availableForCategories);
    categories.push({ categoryId, limitCents: limit, basis: 'history_median' });
    availableForCategories -= limit;
  }

  const allocatedTotal = fixed + emergency + goalsCents + categories.reduce((sum, c) => sum + c.limitCents, 0);
  const freeReserve = Math.max(0, income - allocatedTotal);
  notes.push(`Free reserve: ${freeReserve} cents (unallocated remainder).`);
  notes.push(`Total allocation equals income: ${allocatedTotal + freeReserve} = ${income}.`);
  if (categories.length === 0) {
    notes.push('No spending history yet — category limits are not suggested; add them manually.');
  }

  return { incomeCents: income, fixedCents: fixed, emergencyCents: emergency, goalsCents, categories, freeReserveCents: freeReserve, notes };
}
