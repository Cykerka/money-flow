import { create } from 'zustand';
import * as FileSystem from 'expo-file-system';

import { addDaysISO, todayISO } from '../utils/dates';

export interface LocalTransaction {
  id: string;
  type: 'income' | 'expense';
  amountCents: number;
  categoryId: string;
  note?: string;
  /** Local calendar date, 'YYYY-MM-DD'. */
  occurredAt: string;
  createdAt: number;
}

export type GoalStatus = 'active' | 'paused' | 'completed';

export interface LocalGoal {
  id: string;
  name: string;
  targetCents: number;
  savedCents: number;
  deadline: string | null;
  /** 1 (low) – 5 (high); higher priority goals are funded first. */
  priority: number;
  status: GoalStatus;
  createdAt: number;
}

/** A planned, not-yet-paid obligation (rent, utilities, a one-off bill). */
export interface LocalBill {
  id: string;
  name: string;
  amountCents: number;
  dueDate: string;
  paid: boolean;
  createdAt: number;
}

/** Facts entered during onboarding and editable in Settings. */
export interface Profile {
  monthlyIncomeCents: number;
  openingBalanceCents: number;
  nextSalaryDate: string | null;
  /** Share of income kept as an emergency reserve (0.1 = 10%). */
  emergencyPct: number;
  onboardingComplete: boolean;
}

export interface PersistedData {
  version: 2;
  profile: Profile;
  transactions: LocalTransaction[];
  budgets: Record<string, number>;
  goals: LocalGoal[];
  bills: LocalBill[];
}

export interface DemoInput {
  /** 10^currency digits (100 for EUR, 1 for JPY). */
  divisor: number;
}

interface DataState extends PersistedData {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  addTransaction: (input: Omit<LocalTransaction, 'id' | 'createdAt'>) => void;
  deleteTransaction: (id: string) => void;
  setBudget: (categoryId: string, limitCents: number) => void;
  removeBudget: (categoryId: string) => void;
  addGoal: (input: { name: string; targetCents: number; deadline: string | null; priority?: number }) => void;
  updateGoal: (
    id: string,
    input: { name: string; targetCents: number; deadline: string | null; priority: number },
  ) => void;
  deleteGoal: (id: string) => void;
  contributeToGoal: (goalId: string, amountCents: number) => void;
  withdrawFromGoal: (goalId: string, amountCents: number) => void;
  setGoalStatus: (goalId: string, status: GoalStatus) => void;
  setProfile: (input: Partial<Profile>) => void;
  addBill: (input: { name: string; amountCents: number; dueDate: string }) => void;
  deleteBill: (id: string) => void;
  toggleBillPaid: (id: string) => void;
  loadDemo: (input: DemoInput) => void;
  resetAll: () => void;
}

export const EMPTY_PROFILE: Profile = {
  monthlyIncomeCents: 0,
  openingBalanceCents: 0,
  nextSalaryDate: null,
  emergencyPct: 0.1,
  onboardingComplete: false,
};

const EMPTY: PersistedData = {
  version: 2,
  profile: { ...EMPTY_PROFILE },
  transactions: [],
  budgets: {},
  goals: [],
  bills: [],
};

function dataUri(): string | null {
  return FileSystem.documentDirectory ? `${FileSystem.documentDirectory}moneyflow-local.json` : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function positiveInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}

function sanitizeProfile(raw: unknown): Profile {
  if (!isRecord(raw)) return { ...EMPTY_PROFILE };
  const income = positiveInt(raw.monthlyIncomeCents) ?? 0;
  const opening =
    typeof raw.openingBalanceCents === 'number' &&
    Number.isSafeInteger(raw.openingBalanceCents) &&
    raw.openingBalanceCents >= 0
      ? raw.openingBalanceCents
      : 0;
  const nextSalaryDate =
    typeof raw.nextSalaryDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.nextSalaryDate)
      ? raw.nextSalaryDate
      : null;
  const emergencyPct =
    typeof raw.emergencyPct === 'number' && raw.emergencyPct >= 0 && raw.emergencyPct <= 0.5
      ? raw.emergencyPct
      : 0.1;
  return {
    monthlyIncomeCents: income,
    openingBalanceCents: opening,
    nextSalaryDate,
    emergencyPct,
    onboardingComplete: raw.onboardingComplete === true,
  };
}

function sanitize(raw: unknown): PersistedData {
  if (!isRecord(raw)) return { ...EMPTY, profile: { ...EMPTY_PROFILE } };
  const transactions = Array.isArray(raw.transactions)
    ? raw.transactions.filter((tx): tx is LocalTransaction => {
        if (!isRecord(tx)) return false;
        return (
          typeof tx.id === 'string' &&
          (tx.type === 'income' || tx.type === 'expense') &&
          typeof tx.amountCents === 'number' &&
          Number.isSafeInteger(tx.amountCents) &&
          tx.amountCents > 0 &&
          typeof tx.categoryId === 'string' &&
          typeof tx.occurredAt === 'string' &&
          typeof tx.createdAt === 'number'
        );
      })
    : [];
  const budgets: Record<string, number> = {};
  if (isRecord(raw.budgets)) {
    for (const [key, value] of Object.entries(raw.budgets)) {
      if (Number.isSafeInteger(value) && (value as number) > 0) budgets[key] = value as number;
    }
  }
  const goals = Array.isArray(raw.goals)
    ? raw.goals
        .filter((goal): goal is Record<string, unknown> => {
          if (!isRecord(goal)) return false;
          return (
            typeof goal.id === 'string' &&
            typeof goal.name === 'string' &&
            positiveInt(goal.targetCents) !== null &&
            typeof goal.savedCents === 'number' &&
            Number.isSafeInteger(goal.savedCents) &&
            goal.savedCents >= 0 &&
            (goal.deadline === null || typeof goal.deadline === 'string') &&
            typeof goal.createdAt === 'number'
          );
        })
        .map((goal) => ({
          id: goal.id as string,
          name: goal.name as string,
          targetCents: goal.targetCents as number,
          savedCents: goal.savedCents as number,
          deadline: (goal.deadline as string | null) ?? null,
          priority:
            typeof goal.priority === 'number' && Number.isSafeInteger(goal.priority)
              ? Math.min(5, Math.max(1, goal.priority))
              : 1,
          status:
            goal.status === 'paused' || goal.status === 'completed' ? goal.status : ('active' as GoalStatus),
          createdAt: goal.createdAt as number,
        }))
    : [];
  const bills = Array.isArray(raw.bills)
    ? raw.bills
        .filter((bill): bill is Record<string, unknown> => {
          if (!isRecord(bill)) return false;
          return (
            typeof bill.id === 'string' &&
            typeof bill.name === 'string' &&
            positiveInt(bill.amountCents) !== null &&
            typeof bill.dueDate === 'string' &&
            typeof bill.createdAt === 'number'
          );
        })
        .map((bill) => ({
          id: bill.id as string,
          name: bill.name as string,
          amountCents: bill.amountCents as number,
          dueDate: bill.dueDate as string,
          paid: bill.paid === true,
          createdAt: bill.createdAt as number,
        }))
    : [];
  return { version: 2, profile: sanitizeProfile(raw.profile), transactions, budgets, goals, bills };
}

/** Serializes writes so rapid taps cannot interleave/corrupt the JSON file. */
let writeQueue: Promise<void> = Promise.resolve();

function persist(data: PersistedData): void {
  const uri = dataUri();
  if (!uri) return;
  const payload = JSON.stringify(data);
  writeQueue = writeQueue
    .then(() => FileSystem.writeAsStringAsync(uri, payload))
    .catch(() => undefined);
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const useDataStore = create<DataState>()((set, get) => {
  const commit = (update: (state: DataState) => Partial<DataState>) => {
    set(update);
    const { version, profile, transactions, budgets, goals, bills } = get();
    persist({ version, profile, transactions, budgets, goals, bills });
  };

  return {
    ...EMPTY,
    profile: { ...EMPTY_PROFILE },
    hydrated: false,

    hydrate: async () => {
      if (get().hydrated) return;
      let data: PersistedData = { ...EMPTY, profile: { ...EMPTY_PROFILE } };
      const uri = dataUri();
      if (uri) {
        try {
          const info = await FileSystem.getInfoAsync(uri);
          if (info.exists) {
            data = sanitize(JSON.parse(await FileSystem.readAsStringAsync(uri)));
          }
        } catch {
          // Corrupted/unreadable file — start clean rather than crashing.
        }
      }
      set({ ...data, hydrated: true });
    },

    addTransaction: (input) => {
      const tx: LocalTransaction = {
        ...input,
        note: input.note?.trim() || undefined,
        id: makeId(),
        createdAt: Date.now(),
      };
      commit((state) => ({ transactions: [tx, ...state.transactions] }));
    },

    deleteTransaction: (id) => {
      commit((state) => ({ transactions: state.transactions.filter((tx) => tx.id !== id) }));
    },

    setBudget: (categoryId, limitCents) => {
      if (!Number.isSafeInteger(limitCents) || limitCents <= 0) return;
      commit((state) => ({ budgets: { ...state.budgets, [categoryId]: limitCents } }));
    },

    removeBudget: (categoryId) => {
      commit((state) => {
        const next = { ...state.budgets };
        delete next[categoryId];
        return { budgets: next };
      });
    },

    addGoal: (input) => {
      if (!input.name.trim() || !Number.isSafeInteger(input.targetCents) || input.targetCents <= 0) return;
      const priority = Math.min(5, Math.max(1, Math.round(input.priority ?? 1)));
      const goal: LocalGoal = {
        id: makeId(),
        name: input.name.trim(),
        targetCents: input.targetCents,
        savedCents: 0,
        deadline: input.deadline,
        priority,
        status: 'active',
        createdAt: Date.now(),
      };
      commit((state) => ({ goals: [goal, ...state.goals] }));
    },

    updateGoal: (id, input) => {
      if (!input.name.trim() || !Number.isSafeInteger(input.targetCents) || input.targetCents <= 0) return;
      const priority = Math.min(5, Math.max(1, Math.round(input.priority)));
      commit((state) => ({
        goals: state.goals.map((goal) =>
          goal.id === id
            ? {
                ...goal,
                name: input.name.trim(),
                targetCents: input.targetCents,
                deadline: input.deadline,
                priority,
              }
            : goal,
        ),
      }));
    },

    deleteGoal: (id) => {
      commit((state) => ({ goals: state.goals.filter((goal) => goal.id !== id) }));
    },

    contributeToGoal: (goalId, amountCents) => {
      if (!Number.isSafeInteger(amountCents) || amountCents <= 0) return;
      commit((state) => ({
        goals: state.goals.map((goal) => {
          if (goal.id !== goalId) return goal;
          const saved = goal.savedCents + amountCents;
          return {
            ...goal,
            savedCents: saved,
            status: saved >= goal.targetCents && goal.status === 'active' ? 'completed' : goal.status,
          };
        }),
      }));
    },

    withdrawFromGoal: (goalId, amountCents) => {
      if (!Number.isSafeInteger(amountCents) || amountCents <= 0) return;
      commit((state) => ({
        goals: state.goals.map((goal) => {
          if (goal.id !== goalId) return goal;
          const saved = Math.max(0, goal.savedCents - amountCents);
          return {
            ...goal,
            savedCents: saved,
            status: goal.status === 'completed' && saved < goal.targetCents ? 'active' : goal.status,
          };
        }),
      }));
    },

    setGoalStatus: (goalId, status) => {
      commit((state) => ({
        goals: state.goals.map((goal) => (goal.id === goalId ? { ...goal, status } : goal)),
      }));
    },

    setProfile: (input) => {
      commit((state) => ({ profile: { ...state.profile, ...input } }));
    },

    addBill: (input) => {
      if (!input.name.trim() || !Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) return;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) return;
      const bill: LocalBill = {
        id: makeId(),
        name: input.name.trim(),
        amountCents: input.amountCents,
        dueDate: input.dueDate,
        paid: false,
        createdAt: Date.now(),
      };
      commit((state) => ({ bills: [...state.bills, bill] }));
    },

    deleteBill: (id) => {
      commit((state) => ({ bills: state.bills.filter((bill) => bill.id !== id) }));
    },

    toggleBillPaid: (id) => {
      commit((state) => ({
        bills: state.bills.map((bill) => (bill.id === id ? { ...bill, paid: !bill.paid } : bill)),
      }));
    },

    loadDemo: ({ divisor }) => {
      const money = (units: number) => Math.round(units * divisor);
      const today = todayISO();
      const demoGoalId = `demo-goal-${Date.now().toString(36)}`;
      const now = Date.now();
      const demo: PersistedData = {
        version: 2,
        profile: {
          monthlyIncomeCents: money(2000),
          openingBalanceCents: money(1787),
          nextSalaryDate: addDaysISO(today, 30),
          emergencyPct: 0.1,
          onboardingComplete: true,
        },
        transactions: [
          {
            id: `demo-t1-${now}`,
            type: 'expense',
            amountCents: money(45),
            categoryId: 'food',
            note: 'Groceries',
            occurredAt: addDaysISO(today, -3),
            createdAt: now - 3,
          },
          {
            id: `demo-t2-${now}`,
            type: 'expense',
            amountCents: money(12),
            categoryId: 'transport',
            note: 'Bus pass',
            occurredAt: addDaysISO(today, -2),
            createdAt: now - 2,
          },
          {
            id: `demo-t3-${now}`,
            type: 'expense',
            amountCents: money(30),
            categoryId: 'fun',
            note: 'Cinema',
            occurredAt: addDaysISO(today, -1),
            createdAt: now - 1,
          },
        ],
        budgets: {
          food: money(350),
          transport: money(80),
          fun: money(120),
        },
        goals: [
          {
            id: demoGoalId,
            name: 'PlayStation 5',
            targetCents: money(1000),
            savedCents: money(200),
            deadline: addDaysISO(today, 60),
            priority: 3,
            status: 'active',
            createdAt: now - 10,
          },
        ],
        bills: [
          {
            id: `demo-b1-${now}`,
            name: 'Rent',
            amountCents: money(300),
            dueDate: addDaysISO(today, 4),
            paid: false,
            createdAt: now - 4,
          },
          {
            id: `demo-b2-${now}`,
            name: 'Internet',
            amountCents: money(25),
            dueDate: addDaysISO(today, 9),
            paid: false,
            createdAt: now - 5,
          },
        ],
      };
      set({ ...demo });
      persist(demo);
    },

    resetAll: () => {
      const empty: PersistedData = { ...EMPTY, profile: { ...EMPTY_PROFILE } };
      set({ ...empty });
      persist(empty);
    },
  };
});
