import { describe, expect, it } from 'vitest';
import { allocateAcrossGoals, goalProgress } from '../src/goals';
import type { FinancialSnapshot, Goal, GoalContribution } from '../src/types';

const asOf = '2026-01-01';

const goalA: Goal = { id: 'a', name: 'New iPhone', targetCents: 120000, deadline: '2026-06-30', priority: 1, status: 'active' };
const goalB: Goal = { id: 'b', name: 'Vacation', targetCents: 200000, deadline: '2026-05-31', priority: 2, status: 'active' };
const contributions: GoalContribution[] = [{ id: 'c1', goalId: 'b', amountCents: 50000, occurredAt: '2025-12-15' }];

const snapshot: Pick<FinancialSnapshot, 'goals' | 'contributions'> = { goals: [goalA, goalB], contributions };

describe('goal progress', () => {
  it('computes saved, remaining and required rates', () => {
    const progressB = goalProgress(goalB, contributions, asOf);
    expect(progressB.savedCents).toBe(50000);
    expect(progressB.remainingCents).toBe(150000);
    expect(progressB.monthsLeft).toBe(5); // 150 days / 30
    expect(progressB.requiredMonthlyCents).toBe(30000);
    expect(progressB.requiredWeeklyCents).toBe(7000);

    const progressA = goalProgress(goalA, [], asOf);
    expect(progressA.requiredMonthlyCents).toBe(20000); // 120000 / 6 months
  });
});

describe('allocate across goals', () => {
  it('funds every goal at the required rate when capacity allows', () => {
    const result = allocateAcrossGoals(snapshot, 50000, asOf);
    expect(result.strategy).toBe('full');
    expect(result.requiredTotalCents).toBe(50000);
    expect(result.deficitCents).toBe(0);
    expect(result.allocations.find((a) => a.goalId === 'a')?.monthlyCents).toBe(20000);
    expect(result.allocations.find((a) => a.goalId === 'b')?.monthlyCents).toBe(30000);
    expect(result.allocations.every((a) => a.onTrack)).toBe(true);
  });

  it('scales all goals proportionally when capacity is short', () => {
    const result = allocateAcrossGoals(snapshot, 30000, asOf);
    expect(result.strategy).toBe('scaled');
    expect(result.deficitCents).toBe(20000);
    const total = result.allocations.reduce((sum, a) => sum + a.monthlyCents, 0);
    expect(total).toBe(30000); // sums exactly to capacity after drift fix
    expect(result.allocations.find((a) => a.goalId === 'a')?.monthlyCents).toBe(12000);
    expect(result.allocations.find((a) => a.goalId === 'b')?.monthlyCents).toBe(18000);
    expect(result.allocations.every((a) => !a.onTrack)).toBe(true);
  });

  it('protects higher priority goals in the priority_protected strategy', () => {
    const result = allocateAcrossGoals(snapshot, 30000, asOf, 'priority_protected');
    expect(result.strategy).toBe('priority_protected');
    const goalBAlloc = result.allocations.find((a) => a.goalId === 'b');
    const goalAAlloc = result.allocations.find((a) => a.goalId === 'a');
    expect(goalBAlloc?.monthlyCents).toBe(30000); // priority 2 → funded first
    expect(goalBAlloc?.onTrack).toBe(true);
    expect(goalAAlloc?.monthlyCents).toBe(0); // nothing left
    expect(goalAAlloc?.onTrack).toBe(false);
    expect(goalAAlloc?.projectedMonths).toBeNull();
  });

  it('ignores paused and completed goals', () => {
    const paused: Goal = { ...goalA, status: 'paused' };
    const result = allocateAcrossGoals({ goals: [paused, goalB], contributions }, 50000, asOf);
    expect(result.allocations.map((a) => a.goalId)).toEqual(['b']);
  });
});
