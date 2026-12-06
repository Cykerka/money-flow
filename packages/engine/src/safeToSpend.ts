/**
 * SAFE TO SPEND — how much can be spent until the next income without
 * breaking the financial plan (spec section 8).
 *
 * Window: [asOf, nextIncomeDate). Within the window:
 *
 *   STS = B − P_b − S_g − E_p
 *
 *   B   — current available balance (facts already recorded)
 *   P_b — upcoming bills: planned expenses and subscription charges in the
 *         window that are NOT yet paid (no transaction linked)
 *   S_g — planned goal contributions in the window (rate-based, not yet made)
 *   E_p — remaining category budget limits of the current month
 *         (limit − what has already been spent and is already reflected in B)
 *
 * ANTI-DOUBLE-COUNTING RULES (each covered by unit tests):
 *   1. A recorded expense transaction already reduced B, so it is excluded
 *      from P_b and from E_p (E_p = limit − spent-to-date).
 *   2. A planned expense / subscription counts in P_b only until its
 *      transaction exists (transactionId non-null ⇒ already in B).
 *   3. A made goal contribution already reduced B, so only FUTURE scheduled
 *      contributions are counted in S_g.
 *   4. Insufficient data (no income schedule / no accounts) ⇒ status
 *      'insufficient_data', never an invented number.
 */

import { daysBetween } from './dateUtils';
import { computeBalanceCents, monthRange, nextIncome, spentByCategory } from './snapshot';
import type { FinancialSnapshot } from './types';

export type UpcomingPaymentKind = 'planned_expense' | 'subscription';

export interface UpcomingPayment {
  id: string;
  name: string;
  amountCents: number;
  dueDate: string;
  kind: UpcomingPaymentKind;
}

export interface SafeToSpendBreakdown {
  balanceCents: number;
  upcomingBillsCents: number;
  goalSavingsCents: number;
  budgetRemainingCents: number;
}

export type SafeToSpendStatus = 'ok' | 'insufficient_data';

export interface SafeToSpendResult {
  status: SafeToSpendStatus;
  reason?: 'no_accounts' | 'no_income_schedule';
  asOf: string;
  nextIncomeDate: string | null;
  daysUntilIncome: number | null;
  breakdown: SafeToSpendBreakdown | null;
  safeToSpendCents: number | null;
  dailyCents: number | null;
  weeklyCents: number | null;
  monthlyCents: number | null;
  upcomingPayments: UpcomingPayment[];
}

export interface GoalRate {
  goalId: string;
  monthlyCents: number;
}

function insufficient(asOf: string, reason: 'no_accounts' | 'no_income_schedule'): SafeToSpendResult {
  return {
    status: 'insufficient_data',
    reason,
    asOf,
    nextIncomeDate: null,
    daysUntilIncome: null,
    breakdown: null,
    safeToSpendCents: null,
    dailyCents: null,
    weeklyCents: null,
    monthlyCents: null,
    upcomingPayments: [],
  };
}

export function computeSafeToSpend(s: FinancialSnapshot, goalRates: GoalRate[]): SafeToSpendResult {
  const asOf = s.asOf;
  if (s.accounts.length === 0) return insufficient(asOf, 'no_accounts');

  const income = nextIncome(s, asOf);
  if (!income) return insufficient(asOf, 'no_income_schedule');

  const days = Math.max(daysBetween(asOf, income.date), 1); // window is at least one day
  const windowEnd = income.date; // exclusive

  // B — facts
  const balanceCents = computeBalanceCents(s);

  // P_b — unpaid obligations in the window (rule 2)
  const upcomingPayments: UpcomingPayment[] = [];
  for (const pe of s.plannedExpenses) {
    if (pe.transactionId !== null) continue; // already paid → already in B (rule 2)
    if (pe.dueDate >= asOf && pe.dueDate < windowEnd) {
      upcomingPayments.push({ id: pe.id, name: pe.name, amountCents: pe.amountCents, dueDate: pe.dueDate, kind: 'planned_expense' });
    }
  }
  for (const sub of s.subscriptions) {
    if (!sub.active) continue;
    if (sub.nextChargeDate >= asOf && sub.nextChargeDate < windowEnd) {
      upcomingPayments.push({ id: sub.id, name: sub.name, amountCents: sub.amountCents, dueDate: sub.nextChargeDate, kind: 'subscription' });
    }
  }
  upcomingPayments.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id));
  const upcomingBillsCents = upcomingPayments.reduce((sum, p) => sum + p.amountCents, 0);

  // S_g — future scheduled contributions (rule 3): daily rate × window days
  const goalSavingsCents = goalRates.reduce(
    (sum, rate) => sum + Math.round((rate.monthlyCents / 30) * days),
    0,
  );

  // E_p — remaining category limits this month (rule 1: spent-to-date already reduced B)
  const { start, endInclusive } = monthRange(asOf);
  const spentThisMonth = spentByCategory(s, start, endInclusive);
  const budgetRemainingCents = s.budget.items.reduce((sum, item) => {
    const spent = spentThisMonth[item.categoryId] ?? 0;
    return sum + Math.max(0, item.limitCents - spent);
  }, 0);

  const safeToSpendCents = balanceCents - upcomingBillsCents - goalSavingsCents - budgetRemainingCents;

  return {
    status: 'ok',
    asOf,
    nextIncomeDate: income.date,
    daysUntilIncome: days,
    breakdown: { balanceCents, upcomingBillsCents, goalSavingsCents, budgetRemainingCents },
    safeToSpendCents,
    dailyCents: Math.floor(safeToSpendCents / days),
    weeklyCents: Math.round((safeToSpendCents * 7) / days),
    monthlyCents: Math.round((safeToSpendCents * 30) / days),
    upcomingPayments,
  };
}
