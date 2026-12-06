import { describe, expect, it } from 'vitest';
import { budgetStatus, suggestBudget } from '../src/budget';
import type { FinancialSnapshot } from '../src/types';

const asOf = '2026-01-01';

function baseSnapshot(overrides: Partial<FinancialSnapshot> = {}): FinancialSnapshot {
  return {
    asOf,
    currency: 'EUR',
    accounts: [{ id: 'acc', name: 'Cash', openingBalanceCents: 0 }],
    transactions: [
      { id: 't-oct', accountId: 'acc', type: 'expense', amountCents: 25000, categoryId: 'food', occurredAt: '2025-10-15' },
      { id: 't-nov', accountId: 'acc', type: 'expense', amountCents: 25000, categoryId: 'food', occurredAt: '2025-11-15' },
      { id: 't-dec', accountId: 'acc', type: 'expense', amountCents: 25000, categoryId: 'food', occurredAt: '2025-12-15' },
    ],
    categories: [
      { id: 'food', name: 'Food', kind: 'expense' },
      { id: 'salary', name: 'Salary', kind: 'income' },
    ],
    budget: { id: 'b1', items: [] },
    goals: [{ id: 'g1', name: 'Emergency Fund', targetCents: 30000, deadline: '2026-04-01', priority: 1, status: 'active' }],
    contributions: [],
    incomeSchedules: [
      { id: 'sal', name: 'Salary', amountCents: 200000, frequency: 'monthly', nextDate: '2026-01-31', active: true },
    ],
    subscriptions: [{ id: 'sub1', name: 'Netflix', amountCents: 10000, period: 'monthly', nextChargeDate: '2026-01-05', active: true }],
    plannedExpenses: [],
    fixedExpenses: [{ id: 'f1', name: 'Rent', amountCents: 60000 }],
    ...overrides,
  };
}

describe('smart budget', () => {
  it('suggests an allocation that always sums to the income', () => {
    const suggestion = suggestBudget(baseSnapshot(), asOf);
    expect(suggestion.incomeCents).toBe(200000);
    expect(suggestion.fixedCents).toBe(70000); // 60000 rent + 10000 Netflix
    expect(suggestion.emergencyCents).toBe(20000); // 10%
    expect(suggestion.goalsCents).toBe(10000); // 30000 over 3 months
    const food = suggestion.categories.find((c) => c.categoryId === 'food');
    expect(food?.limitCents).toBe(25000); // median of 3 months
    expect(food?.basis).toBe('history_median');
    const allocated =
      suggestion.fixedCents +
      suggestion.emergencyCents +
      suggestion.goalsCents +
      suggestion.categories.reduce((sum, c) => sum + c.limitCents, 0) +
      suggestion.freeReserveCents;
    expect(allocated).toBe(suggestion.incomeCents);
    expect(suggestion.notes.length).toBeGreaterThan(4);
  });

  it('never suggests category limits without history', () => {
    const suggestion = suggestBudget(baseSnapshot({ transactions: [] }), asOf);
    expect(suggestion.categories).toEqual([]);
    expect(suggestion.notes.some((n) => n.includes('No spending history'))).toBe(true);
  });
});

describe('budget status', () => {
  const budget = { id: 'b1', items: [{ categoryId: 'food', limitCents: 25000 }] };

  it('marks ok / warning / over / unused correctly', () => {
    const ok = budgetStatus(baseSnapshot({ budget, transactions: [janTx(20000)] }), asOf);
    expect(ok[0]).toMatchObject({ spentCents: 20000, remainingCents: 5000, usagePct: 80, status: 'ok' });

    const warning = budgetStatus(baseSnapshot({ budget, transactions: [janTx(22000)] }), asOf);
    expect(warning[0].status).toBe('warning');

    const over = budgetStatus(baseSnapshot({ budget, transactions: [janTx(26000)] }), asOf);
    expect(over[0].status).toBe('over');
    expect(over[0].remainingCents).toBe(-1000);

    const unused = budgetStatus(baseSnapshot({ budget, transactions: [] }), asOf);
    expect(unused[0].status).toBe('unused');
  });

  it('ignores expenses from other months', () => {
    const items = budgetStatus(baseSnapshot({ budget }), asOf); // history is Oct–Dec only
    expect(items[0].spentCents).toBe(0);
  });
});

function janTx(amountCents: number) {
  return { id: `jan-${amountCents}`, accountId: 'acc', type: 'expense' as const, amountCents, categoryId: 'food', occurredAt: '2026-01-10' };
}
