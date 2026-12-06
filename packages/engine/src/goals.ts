/**
 * MULTIPLE GOALS — progress per goal and priority/deadline-aware allocation
 * of the monthly savings capacity across all active goals (spec section 7).
 *
 * Deterministic ordering: priority DESC, then deadline ASC (open-ended last),
 * then id ASC. Two conflict strategies:
 *   - 'proportional' (default): every required rate is scaled by the same
 *     factor so the total fits the capacity — all goals slow down together.
 *   - 'priority_protected': goals are funded in order until the capacity runs
 *     out; lower-priority goals get the remainder and are marked at risk.
 */

import { monthsBetween } from './dateUtils';
import type { FinancialSnapshot, Goal, GoalContribution } from './types';

export interface GoalProgress {
  goalId: string;
  savedCents: number;
  remainingCents: number;
  /** Null for open-ended goals (no deadline). */
  monthsLeft: number | null;
  /** Required monthly rate to finish by the deadline; null for open-ended. */
  requiredMonthlyCents: number | null;
  requiredWeeklyCents: number | null;
}

export function goalProgress(goal: Goal, contributions: GoalContribution[], asOf: string): GoalProgress {
  const saved = contributions
    .filter((c) => c.goalId === goal.id)
    .reduce((sum, c) => sum + c.amountCents, 0);
  const remaining = Math.max(0, goal.targetCents - saved);
  const monthsLeft = goal.deadline ? Math.max(monthsBetween(asOf, goal.deadline), 1 / 30) : null;
  const requiredMonthly = monthsLeft !== null && remaining > 0 ? Math.round(remaining / monthsLeft) : monthsLeft !== null ? 0 : null;
  return {
    goalId: goal.id,
    savedCents: saved,
    remainingCents: remaining,
    monthsLeft,
    requiredMonthlyCents: requiredMonthly,
    requiredWeeklyCents: requiredMonthly !== null ? Math.round((requiredMonthly * 7) / 30) : null,
  };
}

export type AllocationStrategy = 'proportional' | 'priority_protected';

export interface GoalAllocation {
  goalId: string;
  monthlyCents: number;
  requiredMonthlyCents: number | null;
  /** true when the monthly rate meets the required rate (or the goal is open-ended). */
  onTrack: boolean;
  /** Projected months to finish at the allocated rate; null when it cannot finish. */
  projectedMonths: number | null;
}

export interface AllocationResult {
  strategy: 'full' | 'scaled' | 'priority_protected' | 'no_capacity';
  capacityMonthlyCents: number;
  requiredTotalCents: number;
  allocations: GoalAllocation[];
  deficitCents: number;
}

function projectedMonths(remaining: number, monthly: number): number | null {
  if (monthly <= 0) return remaining <= 0 ? 0 : null;
  return remaining / monthly;
}

function activeGoalsSorted(goals: Goal[]): Goal[] {
  return goals
    .filter((g) => g.status === 'active')
    .sort(
      (a, b) =>
        b.priority - a.priority ||
        (a.deadline ?? '9999-12-31').localeCompare(b.deadline ?? '9999-12-31') ||
        a.id.localeCompare(b.id),
    );
}

function withOnTrack(goal: Goal, progress: GoalProgress, monthlyCents: number): GoalAllocation {
  const required = progress.requiredMonthlyCents;
  const onTrack = required === null || required === 0 ? true : monthlyCents >= required;
  return {
    goalId: goal.id,
    monthlyCents,
    requiredMonthlyCents: required,
    onTrack,
    projectedMonths: projectedMonths(progress.remainingCents, monthlyCents),
  };
}

export function allocateAcrossGoals(
  snapshot: Pick<FinancialSnapshot, 'goals' | 'contributions'>,
  capacityMonthlyCents: number,
  asOf: string,
  strategy: AllocationStrategy = 'proportional',
): AllocationResult {
  const goals = activeGoalsSorted(snapshot.goals);
  const progresses = goals.map((g) => goalProgress(g, snapshot.contributions, asOf));
  const requiredTotal = progresses.reduce((sum, p) => sum + (p.requiredMonthlyCents ?? 0), 0);

  if (goals.length === 0 || capacityMonthlyCents <= 0) {
    return {
      strategy: capacityMonthlyCents <= 0 && goals.length > 0 ? 'no_capacity' : 'full',
      capacityMonthlyCents,
      requiredTotalCents: requiredTotal,
      allocations: goals.map((g, i) => withOnTrack(g, progresses[i], 0)),
      deficitCents: Math.max(0, requiredTotal - capacityMonthlyCents),
    };
  }

  // Everything fits at the required rates.
  if (requiredTotal <= capacityMonthlyCents) {
    return {
      strategy: 'full',
      capacityMonthlyCents,
      requiredTotalCents: requiredTotal,
      allocations: goals.map((g, i) => withOnTrack(g, progresses[i], progresses[i].requiredMonthlyCents ?? 0)),
      deficitCents: 0,
    };
  }

  if (strategy === 'priority_protected') {
    let remainingCapacity = capacityMonthlyCents;
    const allocations = goals.map((g, i) => {
      const required = progresses[i].requiredMonthlyCents ?? 0;
      const monthly = Math.min(required, remainingCapacity);
      remainingCapacity -= monthly;
      return withOnTrack(g, progresses[i], monthly);
    });
    return {
      strategy: 'priority_protected',
      capacityMonthlyCents,
      requiredTotalCents: requiredTotal,
      allocations,
      deficitCents: requiredTotal - capacityMonthlyCents,
    };
  }

  // Proportional: scale every required rate by the same factor, then fix the
  // rounding drift on the goal with the largest required rate (ties → first
  // in sort order) so the sum matches the capacity exactly.
  const scale = capacityMonthlyCents / requiredTotal;
  const monthly = progresses.map((p) => Math.round((p.requiredMonthlyCents ?? 0) * scale));
  const drift = capacityMonthlyCents - monthly.reduce((sum, m) => sum + m, 0);
  if (drift !== 0) {
    let fixIndex = -1;
    let largest = -1;
    monthly.forEach((m, i) => {
      const required = progresses[i].requiredMonthlyCents ?? 0;
      if (required > largest) {
        largest = required;
        fixIndex = i;
      }
    });
    if (fixIndex >= 0) monthly[fixIndex] += drift;
  }
  return {
    strategy: 'scaled',
    capacityMonthlyCents,
    requiredTotalCents: requiredTotal,
    allocations: goals.map((g, i) => withOnTrack(g, progresses[i], monthly[i])),
    deficitCents: requiredTotal - capacityMonthlyCents,
  };
}
