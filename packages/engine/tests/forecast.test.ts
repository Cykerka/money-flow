import { describe, expect, it } from 'vitest';
import { forecast } from '../src/forecast';
import type { FinancialSnapshot } from '../src/types';

const asOf = '2026-01-01';

function baseSnapshot(overrides: Partial<FinancialSnapshot> = {}): FinancialSnapshot {
  return {
    asOf,
    currency: 'EUR',
    accounts: [{ id: 'acc', name: 'Cash', openingBalanceCents: 100000 }],
    transactions: [
      { id: 't-oct', accountId: 'acc', type: 'expense', amountCents: 25000, categoryId: 'food', occurredAt: '2025-10-15' },
      { id: 't-nov', accountId: 'acc', type: 'expense', amountCents: 25000, categoryId: 'food', occurredAt: '2025-11-15' },
      { id: 't-dec', accountId: 'acc', type: 'expense', amountCents: 25000, categoryId: 'food', occurredAt: '2025-12-15' },
    ],
    categories: [{ id: 'food', name: 'Food', kind: 'expense' }],
    budget: { id: 'b1', items: [] },
    goals: [{ id: 'g1', name: 'Emergency Fund', targetCents: 30000, deadline: '2026-04-01', priority: 1, status: 'active' }],
    contributions: [],
    incomeSchedules: [
      { id: 'sal', name: 'Salary', amountCents: 200000, frequency: 'monthly', nextDate: '2026-01-31', active: true },
    ],
    subscriptions: [],
    plannedExpenses: [],
    fixedExpenses: [],
    ...overrides,
  };
}

describe('forecast', () => {
  it('projects three scenarios with enough history', () => {
    const result = forecast(baseSnapshot(), 3);
    expect(result.status).toBe('ok');
    expect(result.scenarios.map((s) => s.name)).toEqual(['base', 'optimistic', 'pessimistic']);

    const base = result.scenarios[0];
    // balance 100000 − 75000 spent; net = 200000 income − 25000 expenses − 10000 goals
    expect(base.monthlyNetCents).toBe(165000);
    expect(base.points).toHaveLength(3);
    expect(base.points[0]).toMatchObject({ monthOffset: 1, date: '2026-02-01', balanceCents: 190000 });
    expect(base.points[2].balanceCents).toBe(25000 + 165000 * 3);

    expect(result.scenarios[1].monthlyNetCents).toBe(167500); // expenses −10%
    expect(result.scenarios[2].monthlyNetCents).toBe(162500); // expenses +10%
  });

  it('refuses to forecast without history', () => {
    const result = forecast(
      baseSnapshot({ transactions: [{ id: 't-dec', accountId: 'acc', type: 'expense', amountCents: 25000, categoryId: 'food', occurredAt: '2025-12-15' }] }),
      12,
    );
    expect(result.status).toBe('insufficient_data');
    expect(result.reason).toBe('not_enough_history');
    expect(result.scenarios).toEqual([]);
  });
});
