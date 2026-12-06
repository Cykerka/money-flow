import { describe, expect, it } from 'vitest';
import { applyPatch, dryRun, summarize } from '../src/diff';
import type { FinancialSnapshot } from '../src/types';

const asOf = '2026-01-01';

function baseSnapshot(): FinancialSnapshot {
  return {
    asOf,
    currency: 'EUR',
    accounts: [{ id: 'acc', name: 'Cash', openingBalanceCents: 150000 }],
    transactions: [],
    categories: [{ id: 'food', name: 'Food', kind: 'expense' }],
    budget: { id: 'b1', items: [{ categoryId: 'food', limitCents: 35000 }] },
    goals: [],
    contributions: [],
    incomeSchedules: [
      { id: 'sal', name: 'Salary', amountCents: 200000, frequency: 'monthly', nextDate: '2026-01-31', active: true },
    ],
    subscriptions: [],
    plannedExpenses: [{ id: 'pe1', name: 'Rent', amountCents: 30000, dueDate: '2026-01-05', transactionId: null }],
    fixedExpenses: [],
  };
}

describe('dry run', () => {
  it('shows the impact of a budget limit change without mutating the snapshot', () => {
    const snapshot = baseSnapshot();
    const { after, summaryBefore, summaryAfter, diff } = dryRun(snapshot, { kind: 'set_budget_limit', categoryId: 'food', limitCents: 25000 });

    expect(summaryBefore.safeToSpend.safeToSpendCents).toBe(85000); // 150000 − 30000 − 35000
    expect(summaryAfter.safeToSpend.safeToSpendCents).toBe(95000);
    expect(diff.safeToSpendDeltaCents).toBe(10000);
    expect(diff.budgetLimitDeltas).toEqual([{ categoryId: 'food', deltaCents: -10000 }]);

    // Dry-run never mutates: the original snapshot is untouched.
    expect(snapshot.budget.items[0].limitCents).toBe(35000);
    expect(after.budget.items[0].limitCents).toBe(25000);
    expect(after).not.toBe(snapshot);
  });

  it('shows the impact of adding a goal', () => {
    const snapshot = baseSnapshot();
    const { diff } = dryRun(snapshot, {
      kind: 'add_goal',
      goal: { id: 'g1', name: 'Laptop', targetCents: 30000, deadline: '2026-04-01', priority: 1, status: 'active' },
    });
    // 30000 over 3 months → 10000/month reserved → STS drops by 10000.
    expect(diff.safeToSpendDeltaCents).toBe(-10000);
    expect(diff.goalMonthlyDeltas).toEqual([{ goalId: 'g1', deltaCents: 10000, onTrackChanged: true }]);
  });

  it('summarize composes balance, STS, allocations and budget status', () => {
    const summary = summarize(baseSnapshot());
    expect(summary.balanceCents).toBe(150000);
    expect(summary.safeToSpend.status).toBe('ok');
    expect(summary.goalAllocations.allocations).toEqual([]);
    expect(summary.budgetItems[0]).toMatchObject({ categoryId: 'food', limitCents: 35000, status: 'unused' });
  });

  it('applyPatch adds a new budget item when the category has none', () => {
    const base = baseSnapshot();
    const snapshot: FinancialSnapshot = { ...base, budget: { id: 'b1', items: [] } };
    const after = applyPatch(snapshot, { kind: 'set_budget_limit', categoryId: 'food', limitCents: 10000 });
    expect(after.budget.items).toEqual([{ categoryId: 'food', limitCents: 10000 }]);
  });
});
