/**
 * Domain types of the Financial Calculation Engine.
 *
 * The engine consumes an immutable FinancialSnapshot — a set of FACTS fetched
 * from the database (transactions, budget limits, goals, schedules, ...).
 * It never mutates them and never persists anything: every derived value
 * (balances, Safe to Spend, progress, forecasts) is a pure function of the
 * snapshot, which is what keeps budget / STS / goals / forecasts consistent.
 */

import type { CurrencyCode } from './money';
import type { Frequency } from './dateUtils';

export type TxType = 'income' | 'expense';

export interface Account {
  id: string;
  name: string;
  openingBalanceCents: number;
}

export interface Category {
  id: string;
  name: string;
  kind: TxType;
}

export interface Transaction {
  id: string;
  accountId: string;
  type: TxType;
  /** Always positive; direction is defined by `type`. */
  amountCents: number;
  categoryId: string;
  /** ISO date 'YYYY-MM-DD' (UTC calendar date of the transaction). */
  occurredAt: string;
  note?: string;
}

export interface BudgetItem {
  categoryId: string;
  limitCents: number;
}

export interface Budget {
  id: string;
  items: BudgetItem[];
}

export type GoalStatus = 'active' | 'paused' | 'completed';

export interface Goal {
  id: string;
  name: string;
  targetCents: number;
  /** ISO date or null for open-ended goals. */
  deadline: string | null;
  /** Higher number = higher priority. */
  priority: number;
  status: GoalStatus;
}

export interface GoalContribution {
  id: string;
  goalId: string;
  /** Signed: positive = deposit into the goal, negative = withdrawal. */
  amountCents: number;
  occurredAt: string;
}

export interface IncomeSchedule {
  id: string;
  name: string;
  amountCents: number;
  frequency: Frequency;
  nextDate: string;
  active: boolean;
}

export type SubscriptionPeriod = 'weekly' | 'monthly' | 'yearly';

export interface Subscription {
  id: string;
  name: string;
  amountCents: number;
  period: SubscriptionPeriod;
  nextChargeDate: string;
  active: boolean;
}

export interface PlannedExpense {
  id: string;
  name: string;
  amountCents: number;
  dueDate: string;
  /** Non-null once the planned expense has been paid (its transaction exists). */
  transactionId: string | null;
}

/** Recurring fixed monthly obligation captured during onboarding (rent, insurance, ...). */
export interface FixedExpense {
  id: string;
  name: string;
  amountCents: number;
}

export interface FinancialSnapshot {
  /** The date the snapshot is evaluated at. Always provided by the caller, never Date.now(). */
  asOf: string;
  currency: CurrencyCode;
  accounts: Account[];
  transactions: Transaction[];
  categories: Category[];
  budget: Budget;
  goals: Goal[];
  contributions: GoalContribution[];
  incomeSchedules: IncomeSchedule[];
  subscriptions: Subscription[];
  plannedExpenses: PlannedExpense[];
  fixedExpenses: FixedExpense[];
}
