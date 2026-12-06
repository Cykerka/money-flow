/**
 * Deterministic money engine for the offline app.
 *
 * Facts live in the data store; every figure below is derived on demand:
 * balance, goal progress, allocation, budget status and Safe to Spend.
 * This mirrors the rules in packages/engine (no double counting):
 *   STS = B − P_b − S_g − E_p
 * where B already includes recorded transactions and made contributions,
 * so only unpaid bills and remaining limits are subtracted.
 */

import type { LocalBill, LocalGoal, LocalTransaction, Profile } from '../store/data';
import { addDaysISO, daysBetweenISO, todayISO } from './dates';
import {
  computeBalanceCents,
  spentByCategoryThisMonth,
  totalBudgetRemaining,
  totalSavedCents,
} from './finance';

export interface GoalProgress {
  savedCents: number;
  remainingCents: number;
  /** Null for open-ended goals. */
  monthsLeft: number | null;
  requiredMonthlyCents: number | null;
  requiredWeeklyCents: number | null;
  /** 0–100, capped. */
  pct: number;
  complete: boolean;
}

export interface GoalAllocation {
  goalId: string;
  monthlyCents: number;
  requiredMonthlyCents: number | null;
  onTrack: boolean;
  /** Null when the goal cannot be reached at the allocated rate. */
  projectedMonths: number | null;
}

export type GoalAllocationStrategy = 'full' | 'scaled' | 'no_capacity';

export interface GoalAllocationResult {
  capacityCents: number;
  requiredTotalCents: number;
  allocations: GoalAllocation[];
  deficitCents: number;
  strategy: GoalAllocationStrategy;
}

export interface BudgetStatusItem {
  categoryId: string;
  limitCents: number;
  spentCents: number;
  remainingCents: number;
  usagePct: number;
  status: 'unused' | 'ok' | 'warning' | 'over';
}

export interface SafeToSpendOk {
  status: 'ok';
  days: number;
  nextIncomeDate: string;
  balanceCents: number;
  billsCents: number;
  goalSavingsCents: number;
  budgetRemainingCents: number;
  safeToSpendCents: number;
  dailyCents: number;
  weeklyCents: number;
  monthlyCents: number;
  upcoming: LocalBill[];
}

export interface SafeToSpendInsufficient {
  status: 'insufficient';
  reason: 'no_income';
}

export type SafeToSpendResult = SafeToSpendOk | SafeToSpendInsufficient;

/** Next income date, rolling 30-day months forward until it is in the future. */
export function nextIncomeDate(profile: Profile, asOf = todayISO()): string | null {
  if (profile.monthlyIncomeCents <= 0 || !profile.nextSalaryDate) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(profile.nextSalaryDate)) return null;
  let date = profile.nextSalaryDate;
  let guard = 0;
  while (daysBetweenISO(asOf, date) <= 0 && guard < 240) {
    date = addDaysISO(date, 30);
    guard += 1;
  }
  return date;
}

export function emergencyCents(profile: Profile): number {
  return Math.max(0, Math.round(profile.monthlyIncomeCents * profile.emergencyPct));
}

/** Income left for goals after the emergency reserve. */
export function savingsCapacity(profile: Profile): number {
  return Math.max(0, profile.monthlyIncomeCents - emergencyCents(profile));
}

export function balanceCents(
  profile: Profile,
  transactions: LocalTransaction[],
  goals: LocalGoal[],
): number {
  return computeBalanceCents(transactions, goals, profile.openingBalanceCents);
}

export function goalProgress(goal: LocalGoal, asOf = todayISO()): GoalProgress {
  const remaining = Math.max(0, goal.targetCents - goal.savedCents);
  const monthsLeft = goal.deadline
    ? Math.max(daysBetweenISO(asOf, goal.deadline) / 30, 1 / 30)
    : null;
  const requiredMonthly =
    monthsLeft !== null ? (remaining > 0 ? Math.round(remaining / monthsLeft) : 0) : null;
  return {
    savedCents: goal.savedCents,
    remainingCents: remaining,
    monthsLeft,
    requiredMonthlyCents: requiredMonthly,
    requiredWeeklyCents: requiredMonthly !== null ? Math.round((requiredMonthly * 7) / 30) : null,
    pct: goal.targetCents > 0 ? Math.min(100, Math.round((goal.savedCents / goal.targetCents) * 100)) : 0,
    complete: goal.savedCents >= goal.targetCents,
  };
}

function projectedMonths(remaining: number, monthly: number): number | null {
  if (monthly <= 0) return remaining <= 0 ? 0 : null;
  return Math.ceil(remaining / monthly);
}

/** Priority DESC, deadline ASC (open-ended last), id ASC. */
export function sortActiveGoals(goals: LocalGoal[]): LocalGoal[] {
  return goals
    .filter((goal) => goal.status === 'active')
    .sort(
      (a, b) =>
        b.priority - a.priority ||
        (a.deadline ?? '9999-12-31').localeCompare(b.deadline ?? '9999-12-31') ||
        a.id.localeCompare(b.id),
    );
}

export function allocateGoals(
  goals: LocalGoal[],
  capacityCents: number,
  asOf = todayISO(),
): GoalAllocationResult {
  const active = sortActiveGoals(goals);
  const progresses = active.map((goal) => goalProgress(goal, asOf));
  const requiredTotalCents = progresses.reduce((sum, p) => sum + (p.requiredMonthlyCents ?? 0), 0);

  const withRate = (goal: LocalGoal, progress: GoalProgress, monthlyCents: number): GoalAllocation => {
    const required = progress.requiredMonthlyCents;
    return {
      goalId: goal.id,
      monthlyCents,
      requiredMonthlyCents: required,
      onTrack: required === null || required === 0 ? true : monthlyCents >= required,
      projectedMonths: projectedMonths(progress.remainingCents, monthlyCents),
    };
  };

  if (active.length === 0) {
    return {
      capacityCents,
      requiredTotalCents: 0,
      allocations: [],
      deficitCents: 0,
      strategy: 'full',
    };
  }

  if (capacityCents <= 0) {
    return {
      capacityCents,
      requiredTotalCents,
      allocations: active.map((goal, i) => withRate(goal, progresses[i], 0)),
      deficitCents: requiredTotalCents,
      strategy: 'no_capacity',
    };
  }

  if (requiredTotalCents <= capacityCents) {
    return {
      capacityCents,
      requiredTotalCents,
      allocations: active.map((goal, i) =>
        withRate(goal, progresses[i], progresses[i].requiredMonthlyCents ?? 0),
      ),
      deficitCents: 0,
      strategy: 'full',
    };
  }

  const scale = capacityCents / requiredTotalCents;
  const monthly = progresses.map((p) => Math.round((p.requiredMonthlyCents ?? 0) * scale));
  const drift = capacityCents - monthly.reduce((sum, value) => sum + value, 0);
  if (drift !== 0) {
    let fixIndex = -1;
    let largest = -1;
    monthly.forEach((value, index) => {
      const required = progresses[index].requiredMonthlyCents ?? 0;
      if (required > largest) {
        largest = required;
        fixIndex = index;
      }
    });
    if (fixIndex >= 0) monthly[fixIndex] += drift;
  }

  return {
    capacityCents,
    requiredTotalCents,
    allocations: active.map((goal, i) => withRate(goal, progresses[i], monthly[i])),
    deficitCents: requiredTotalCents - capacityCents,
    strategy: 'scaled',
  };
}

export function allocatedGoalTotal(result: GoalAllocationResult): number {
  return result.allocations.reduce((sum, allocation) => sum + allocation.monthlyCents, 0);
}

export function safeToSpend(
  profile: Profile,
  transactions: LocalTransaction[],
  goals: LocalGoal[],
  budgets: Record<string, number>,
  bills: LocalBill[],
  asOf = todayISO(),
): SafeToSpendResult {
  const incomeDate = nextIncomeDate(profile, asOf);
  if (!incomeDate) return { status: 'insufficient', reason: 'no_income' };

  const days = Math.max(daysBetweenISO(asOf, incomeDate), 1);
  const balance = balanceCents(profile, transactions, goals);

  const upcoming = bills
    .filter((bill) => !bill.paid && bill.dueDate >= asOf && bill.dueDate < incomeDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id));
  const billsCents = upcoming.reduce((sum, bill) => sum + bill.amountCents, 0);

  const allocation = allocateGoals(goals, savingsCapacity(profile), asOf);
  const goalSavingsCents = allocation.allocations.reduce(
    (sum, item) => sum + Math.round((item.monthlyCents / 30) * days),
    0,
  );

  const budgetRemainingCents = totalBudgetRemaining(transactions, budgets);
  const safe = balance - billsCents - goalSavingsCents - budgetRemainingCents;

  return {
    status: 'ok',
    days,
    nextIncomeDate: incomeDate,
    balanceCents: balance,
    billsCents,
    goalSavingsCents,
    budgetRemainingCents,
    safeToSpendCents: safe,
    dailyCents: Math.floor(safe / days),
    weeklyCents: Math.round((safe * 7) / days),
    monthlyCents: Math.round((safe * 30) / days),
    upcoming,
  };
}

export function budgetStatus(
  transactions: LocalTransaction[],
  budgets: Record<string, number>,
  monthKey = todayISO().slice(0, 7),
): BudgetStatusItem[] {
  const spent = spentByCategoryThisMonth(transactions, monthKey);
  return Object.entries(budgets)
    .map(([categoryId, limitCents]) => {
      const spentCents = spent[categoryId] ?? 0;
      const remainingCents = limitCents - spentCents;
      const usagePct = limitCents > 0 ? Math.round((spentCents / limitCents) * 100) : 0;
      const status: BudgetStatusItem['status'] =
        spentCents > limitCents
          ? 'over'
          : usagePct >= 85
            ? 'warning'
            : spentCents === 0
              ? 'unused'
              : 'ok';
      return { categoryId, limitCents, spentCents, remainingCents, usagePct, status };
    })
    .sort((a, b) => b.limitCents - a.limitCents || a.categoryId.localeCompare(b.categoryId));
}

export function topSpendingCategory(
  transactions: LocalTransaction[],
  monthKey = todayISO().slice(0, 7),
): { categoryId: string; amountCents: number } | null {
  const spent = spentByCategoryThisMonth(transactions, monthKey);
  const ranked = Object.entries(spent).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const first = ranked[0];
  return first ? { categoryId: first[0], amountCents: first[1] } : null;
}

export { totalSavedCents, totalBudgetRemaining };
