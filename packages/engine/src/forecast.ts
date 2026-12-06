/**
 * FUTURE FORECAST — balance projection over 1/3/6/12 months (spec section 18).
 *
 * base:        income − average monthly expenses − goal rates
 * optimistic:  expenses −10%
 * pessimistic: expenses +10%
 *
 * Requires at least 2 full months of history; otherwise 'insufficient_data'.
 * A forecast is a projection, never a guarantee — the UI must always say so.
 */

import { addMonths } from './dateUtils';
import { allocateAcrossGoals } from './goals';
import { averageMonthlyExpenses, computeBalanceCents, monthlyIncomeCents } from './snapshot';
import { computeCapacity } from './budget';
import type { FinancialSnapshot } from './types';

export type ScenarioName = 'base' | 'optimistic' | 'pessimistic';

export interface ForecastPoint {
  monthOffset: number;
  date: string;
  balanceCents: number;
}

export interface Scenario {
  name: ScenarioName;
  monthlyNetCents: number;
  points: ForecastPoint[];
}

export interface ForecastResult {
  status: 'ok' | 'insufficient_data';
  reason?: 'not_enough_history';
  horizonMonths: number;
  scenarios: Scenario[];
}

export function forecast(s: FinancialSnapshot, horizonMonths = 12): ForecastResult {
  const asOf = s.asOf;
  const avgExpenses = averageMonthlyExpenses(s, asOf, 3);
  if (avgExpenses === null) {
    return { status: 'insufficient_data', reason: 'not_enough_history', horizonMonths, scenarios: [] };
  }

  const income = monthlyIncomeCents(s);
  const capacity = computeCapacity(s, asOf);
  const allocation = allocateAcrossGoals(s, capacity, asOf);
  const goalRates = allocation.allocations.reduce((sum, a) => sum + a.monthlyCents, 0);

  const optimisticExpenses = Math.round(avgExpenses * 0.9);
  const pessimisticExpenses = Math.round(avgExpenses * 1.1);
  const startBalance = computeBalanceCents(s);

  const definitions: Array<{ name: ScenarioName; monthlyNetCents: number }> = [
    { name: 'base', monthlyNetCents: income - avgExpenses - goalRates },
    { name: 'optimistic', monthlyNetCents: income - optimisticExpenses - goalRates },
    { name: 'pessimistic', monthlyNetCents: income - pessimisticExpenses - goalRates },
  ];

  const scenarios: Scenario[] = definitions.map(({ name, monthlyNetCents }) => ({
    name,
    monthlyNetCents,
    points: Array.from({ length: horizonMonths }, (_, k) => ({
      monthOffset: k + 1,
      date: addMonths(asOf, k + 1),
      balanceCents: startBalance + monthlyNetCents * (k + 1),
    })),
  }));

  return { status: 'ok', horizonMonths, scenarios };
}
