/**
 * DRY-RUN / DIFF — the mechanism behind Chat to Change (spec section 10),
 * What If Simulator (section 13) and pre-save previews of manual edits.
 *
 * applyPatch returns a NEW snapshot (the input is never mutated). Dry-run
 * results are never persisted: applying a change always goes through the
 * regular app mutations, which is what guarantees "AI never changes data
 * without confirmation" and "simulations never mutate real data".
 */

import { allocateAcrossGoals, type AllocationResult } from './goals';
import { budgetStatus, computeCapacity, type BudgetStatusItem } from './budget';
import { computeBalanceCents } from './snapshot';
import { computeSafeToSpend, type SafeToSpendResult } from './safeToSpend';
import type { FinancialSnapshot, Goal } from './types';

export type Patch =
  | { kind: 'set_budget_limit'; categoryId: string; limitCents: number }
  | { kind: 'add_goal'; goal: Goal }
  | { kind: 'pause_goal'; goalId: string }
  | { kind: 'resume_goal'; goalId: string }
  | { kind: 'set_goal_deadline'; goalId: string; deadline: string | null }
  | { kind: 'set_goal_priority'; goalId: string; priority: number };

export function applyPatch(s: FinancialSnapshot, patch: Patch): FinancialSnapshot {
  switch (patch.kind) {
    case 'set_budget_limit': {
      const items = s.budget.items.some((i) => i.categoryId === patch.categoryId)
        ? s.budget.items.map((i) => (i.categoryId === patch.categoryId ? { ...i, limitCents: patch.limitCents } : i))
        : [...s.budget.items, { categoryId: patch.categoryId, limitCents: patch.limitCents }];
      return { ...s, budget: { ...s.budget, items } };
    }
    case 'add_goal':
      return { ...s, goals: [...s.goals, patch.goal] };
    case 'pause_goal':
      return { ...s, goals: s.goals.map((g) => (g.id === patch.goalId ? { ...g, status: 'paused' } : g)) };
    case 'resume_goal':
      return { ...s, goals: s.goals.map((g) => (g.id === patch.goalId ? { ...g, status: 'active' } : g)) };
    case 'set_goal_deadline':
      return { ...s, goals: s.goals.map((g) => (g.id === patch.goalId ? { ...g, deadline: patch.deadline } : g)) };
    case 'set_goal_priority':
      return { ...s, goals: s.goals.map((g) => (g.id === patch.goalId ? { ...g, priority: patch.priority } : g)) };
  }
}

export interface Summary {
  balanceCents: number;
  safeToSpend: SafeToSpendResult;
  goalAllocations: AllocationResult;
  budgetItems: BudgetStatusItem[];
}

export function summarize(s: FinancialSnapshot): Summary {
  const asOf = s.asOf;
  const capacity = computeCapacity(s, asOf);
  const allocation = allocateAcrossGoals(s, capacity, asOf);
  const rates = allocation.allocations.map((a) => ({ goalId: a.goalId, monthlyCents: a.monthlyCents }));
  return {
    balanceCents: computeBalanceCents(s),
    safeToSpend: computeSafeToSpend(s, rates),
    goalAllocations: allocation,
    budgetItems: budgetStatus(s, asOf),
  };
}

export interface SummaryDiff {
  balanceDeltaCents: number;
  safeToSpendDeltaCents: number | null;
  goalMonthlyDeltas: Array<{ goalId: string; deltaCents: number; onTrackChanged: boolean }>;
  budgetLimitDeltas: Array<{ categoryId: string; deltaCents: number }>;
}

export function diffSummaries(before: Summary, after: Summary): SummaryDiff {
  const beforeGoals = new Map(before.goalAllocations.allocations.map((a) => [a.goalId, a]));
  const afterGoals = new Map(after.goalAllocations.allocations.map((a) => [a.goalId, a]));
  const goalMonthlyDeltas: SummaryDiff['goalMonthlyDeltas'] = [];
  for (const [goalId, a] of afterGoals) {
    const b = beforeGoals.get(goalId);
    if (b && b.monthlyCents !== a.monthlyCents) {
      goalMonthlyDeltas.push({ goalId, deltaCents: a.monthlyCents - b.monthlyCents, onTrackChanged: b.onTrack !== a.onTrack });
    } else if (!b) {
      goalMonthlyDeltas.push({ goalId, deltaCents: a.monthlyCents, onTrackChanged: a.onTrack });
    }
  }

  const beforeBudget = new Map(before.budgetItems.map((i) => [i.categoryId, i.limitCents]));
  const budgetLimitDeltas: SummaryDiff['budgetLimitDeltas'] = [];
  for (const item of after.budgetItems) {
    const prev = beforeBudget.get(item.categoryId);
    if (prev !== undefined && prev !== item.limitCents) {
      budgetLimitDeltas.push({ categoryId: item.categoryId, deltaCents: item.limitCents - prev });
    } else if (prev === undefined) {
      budgetLimitDeltas.push({ categoryId: item.categoryId, deltaCents: item.limitCents });
    }
  }

  return {
    balanceDeltaCents: after.balanceCents - before.balanceCents,
    safeToSpendDeltaCents:
      before.safeToSpend.safeToSpendCents !== null && after.safeToSpend.safeToSpendCents !== null
        ? after.safeToSpend.safeToSpendCents - before.safeToSpend.safeToSpendCents
        : null,
    goalMonthlyDeltas,
    budgetLimitDeltas,
  };
}

/** Convenience one-liner used by the AI pipeline: dry-run a patch and get the diff. */
export function dryRun(s: FinancialSnapshot, patch: Patch): { after: FinancialSnapshot; summaryBefore: Summary; summaryAfter: Summary; diff: SummaryDiff } {
  const after = applyPatch(s, patch);
  const summaryBefore = summarize(s);
  const summaryAfter = summarize(after);
  return { after, summaryBefore, summaryAfter, diff: diffSummaries(summaryBefore, summaryAfter) };
}
