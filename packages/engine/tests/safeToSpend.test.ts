import { describe, expect, it } from 'vitest';
import { computeSafeToSpend, type GoalRate } from '../src/safeToSpend';
import type { FinancialSnapshot } from '../src/types';

const rates: GoalRate[] = [{ goalId: 'g1', monthlyCents: 25000 }];

function baseSnapshot(overrides: Partial<FinancialSnapshot> = {}): FinancialSnapshot {
  return {
    asOf: '2026-01-01',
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
    ...overrides,
  };
}

describe('safe to spend', () => {
  it('matches the example from the spec: 1500 − 300 − 250 − 350 = 600', () => {
    const result = computeSafeToSpend(baseSnapshot(), rates);
    expect(result.status).toBe('ok');
    expect(result.daysUntilIncome).toBe(30);
    expect(result.safeToSpendCents).toBe(60000);
    expect(result.dailyCents).toBe(2000);
    expect(result.weeklyCents).toBe(14000);
    expect(result.monthlyCents).toBe(60000);
    expect(result.breakdown).toEqual({
      balanceCents: 150000,
      upcomingBillsCents: 30000,
      goalSavingsCents: 25000,
      budgetRemainingCents: 35000,
    });
  });

  it('does not double count a paid bill (anti-double-counting rule 1 & 2)', () => {
    const snapshot = baseSnapshot({
      transactions: [
        { id: 'tx1', accountId: 'acc', type: 'expense', amountCents: 30000, categoryId: 'food', occurredAt: '2026-01-02' },
      ],
      plannedExpenses: [{ id: 'pe1', name: 'Rent', amountCents: 30000, dueDate: '2026-01-02', transactionId: 'tx1' }],
    });
    const result = computeSafeToSpend(snapshot, rates);
    expect(result.breakdown?.upcomingBillsCents).toBe(0);
    // The paid bill is counted exactly once: it reduced the balance...
    expect(result.breakdown?.balanceCents).toBe(120000);
    // ...and consumed part of the category budget (E_p = limit − spent).
    expect(result.breakdown?.budgetRemainingCents).toBe(5000);
    expect(result.safeToSpendCents).toBe(120000 - 0 - 25000 - 5000);
  });

  it('does not count a contribution that was already made (rule 3)', () => {
    const snapshot = baseSnapshot({
      contributions: [{ id: 'c1', goalId: 'g1', amountCents: 25000, occurredAt: '2025-12-20' }],
    });
    const result = computeSafeToSpend(snapshot, rates);
    // The made contribution already reduced the balance (150000 − 25000)...
    expect(result.breakdown?.balanceCents).toBe(125000);
    // ...and S_g only reserves the FUTURE monthly rate, not the made one again.
    expect(result.breakdown?.goalSavingsCents).toBe(25000);
    expect(result.safeToSpendCents).toBe(125000 - 30000 - 25000 - 35000);
  });

  it('returns insufficient data without an income schedule', () => {
    const result = computeSafeToSpend(baseSnapshot({ incomeSchedules: [] }), rates);
    expect(result.status).toBe('insufficient_data');
    expect(result.reason).toBe('no_income_schedule');
    expect(result.safeToSpendCents).toBeNull();
  });

  it('returns insufficient data without accounts', () => {
    const result = computeSafeToSpend(baseSnapshot({ accounts: [] }), rates);
    expect(result.status).toBe('insufficient_data');
    expect(result.reason).toBe('no_accounts');
  });

  it('lists upcoming payments sorted by date', () => {
    const snapshot = baseSnapshot({
      subscriptions: [{ id: 'sub1', name: 'Netflix', amountCents: 1500, period: 'monthly', nextChargeDate: '2026-01-03', active: true }],
    });
    const result = computeSafeToSpend(snapshot, rates);
    expect(result.upcomingPayments.map((p) => p.id)).toEqual(['sub1', 'pe1']);
    expect(result.breakdown?.upcomingBillsCents).toBe(31500);
  });
});
