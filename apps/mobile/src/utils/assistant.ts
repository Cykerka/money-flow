/**
 * Deterministic assistant. It never invents numbers: every answer is computed
 * from the same engine used by the screens. Free text is parsed with a small
 * multilingual rule set; the template buttons call the same intents directly.
 */

import { categoryName, EXPENSE_CATEGORIES } from '../constants/categories';
import type { Locale, TranslationKey } from '../i18n';
import { moneyDivisor } from '../i18n/currencies';
import type { LocalBill, LocalGoal, LocalTransaction, Profile } from '../store/data';
import { addDaysISO, todayISO } from './dates';
import {
  allocatedGoalTotal,
  allocateGoals,
  budgetStatus,
  goalProgress,
  safeToSpend,
  savingsCapacity,
  topSpendingCategory,
} from './engine';
import { formatMoney } from './format';

export type AssistantIntent =
  | 'help'
  | 'sts'
  | 'spent'
  | 'top'
  | 'catLeft'
  | 'goals'
  | 'goalWhen'
  | 'afford'
  | 'subs'
  | 'whatIf'
  | 'income'
  | 'set'
  | 'reduce';

export interface AssistantArgs {
  amountCents?: number;
  categoryId?: string;
  goalId?: string;
}

export interface AssistantProposal {
  categoryId: string;
  /** null = remove the limit entirely. */
  newLimitCents: number | null;
  title: string;
  beforeSts: number | null;
  afterSts: number | null;
}

export interface AssistantReply {
  text: string;
  proposal?: AssistantProposal;
}

export interface AssistantContext {
  profile: Profile;
  transactions: LocalTransaction[];
  goals: LocalGoal[];
  budgets: Record<string, number>;
  bills: LocalBill[];
  currency: string;
  locale: Locale;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const SYNONYMS: Record<string, string[]> = {
  food: ['food', 'еда', 'продукт', 'питание', 'nourriture', 'alimentation'],
  transport: ['transport', 'транспорт', 'машина', 'car', 'voiture'],
  home: ['home', 'дом', 'жиль', 'maison', 'logement'],
  health: ['health', 'здоров', 'аптек', 'santé', 'sante'],
  fun: ['fun', 'entertainment', 'развлеч', 'кино', 'loisir', 'cinéma', 'cinema'],
  shopping: ['shopping', 'покуп', 'achat'],
  other: ['other', 'друг', 'autre'],
};

function fmt(ctx: AssistantContext, cents: number): string {
  return formatMoney(cents, ctx.currency, ctx.locale);
}

function stsNow(ctx: AssistantContext) {
  return safeToSpend(ctx.profile, ctx.transactions, ctx.goals, ctx.budgets, ctx.bills);
}

function didNotCatch(ctx: AssistantContext): AssistantReply {
  const sts = stsNow(ctx);
  const top = topSpendingCategory(ctx.transactions);
  return {
    text: ctx.t('assistantDidNotCatch', {
      s: sts.status === 'ok' ? fmt(ctx, sts.safeToSpendCents) : '—',
      c: top ? categoryName(top.categoryId, ctx.locale) : '—',
    }),
  };
}

function detectCategory(text: string): string | null {
  for (const category of EXPENSE_CATEGORIES) {
    const names = [category.id, category.name.en, category.name.ru, category.name.fr];
    if (names.some((name) => text.includes(name.toLowerCase()))) return category.id;
    const syn = SYNONYMS[category.id] ?? [];
    if (syn.some((word) => text.includes(word))) return category.id;
  }
  return null;
}

function detectGoal(text: string, goals: LocalGoal[]): string | null {
  const match = goals.find((goal) => text.includes(goal.name.toLowerCase()));
  return match ? match.id : null;
}

export function answerIntent(
  intent: AssistantIntent,
  args: AssistantArgs,
  ctx: AssistantContext,
): AssistantReply {
  const t = ctx.t;

  if (intent === 'help') return { text: t('assistantHelp') };

  if (intent === 'sts') {
    const sts = stsNow(ctx);
    if (sts.status !== 'ok') return { text: t('assistantNoData') };
    return {
      text: t('assistantStsReply', {
        s: fmt(ctx, sts.safeToSpendCents),
        d: fmt(ctx, Math.max(0, sts.dailyCents)),
        n: sts.nextIncomeDate,
      }),
    };
  }

  if (intent === 'spent') {
    const monthKey = todayISO().slice(0, 7);
    const list = ctx.transactions.filter(
      (tx) => tx.type === 'expense' && tx.occurredAt.slice(0, 7) === monthKey,
    );
    const total = list.reduce((sum, tx) => sum + tx.amountCents, 0);
    return { text: t('assistantSpentReply', { v: fmt(ctx, total), n: list.length }) };
  }

  if (intent === 'top') {
    const top = topSpendingCategory(ctx.transactions);
    if (!top) return { text: t('assistantTopNone') };
    return {
      text: t('assistantTopReply', {
        c: categoryName(top.categoryId, ctx.locale),
        v: fmt(ctx, top.amountCents),
      }),
    };
  }

  if (intent === 'catLeft') {
    if (!args.categoryId) return { text: t('assistantPick') };
    const name = categoryName(args.categoryId, ctx.locale);
    const item = budgetStatus(ctx.transactions, ctx.budgets).find(
      (row) => row.categoryId === args.categoryId,
    );
    if (!item) return { text: t('assistantCatNoLimit', { c: name }) };
    if (item.status === 'over') {
      return {
        text: t('assistantCatOver', {
          c: name,
          o: fmt(ctx, -item.remainingCents),
          s: fmt(ctx, item.spentCents),
          m: fmt(ctx, item.limitCents),
        }),
      };
    }
    return {
      text: t('assistantCatLeft', {
        c: name,
        l: fmt(ctx, item.remainingCents),
        m: fmt(ctx, item.limitCents),
        s: fmt(ctx, item.spentCents),
        p: item.usagePct,
      }),
    };
  }

  if (intent === 'goals') {
    if (ctx.goals.length === 0) return { text: t('assistantNoGoals') };
    const lines = ctx.goals.map((goal) => {
      const progress = goalProgress(goal);
      return t('assistantGoalLine', {
        name: goal.name,
        saved: fmt(ctx, progress.savedCents),
        target: fmt(ctx, goal.targetCents),
        pct: progress.pct,
      });
    });
    return { text: `${t('assistantGoalsIntro')}\n${lines.join('\n')}` };
  }

  if (intent === 'goalWhen') {
    const goal =
      ctx.goals.find((item) => item.id === args.goalId) ??
      ctx.goals.find((item) => item.status === 'active') ??
      ctx.goals[0];
    if (!goal) return { text: t('assistantNoGoals') };
    if (goal.status !== 'active') return { text: t('assistantGoalNotActive', { g: goal.name }) };
    const progress = goalProgress(goal);
    if (progress.remainingCents <= 0) return { text: t('assistantGoalReached', { g: goal.name }) };
    const allocation = allocateGoals(ctx.goals, savingsCapacity(ctx.profile)).allocations.find(
      (item) => item.goalId === goal.id,
    );
    if (!allocation || allocation.monthlyCents <= 0 || allocation.projectedMonths === null) {
      return { text: t('assistantGoalNoRate', { g: goal.name }) };
    }
    const projectedDate = addDaysISO(todayISO(), allocation.projectedMonths * 30);
    const deadline = goal.deadline ?? '—';
    const params = {
      r: fmt(ctx, allocation.monthlyCents),
      q: fmt(ctx, progress.requiredMonthlyCents ?? 0),
      g: goal.name,
      n: allocation.projectedMonths,
      d: projectedDate,
      dl: deadline,
    };
    return {
      text: allocation.onTrack
        ? t('assistantGoalWhen', params)
        : t('assistantGoalWhenRisk', params),
    };
  }

  if (intent === 'afford') {
    if (!args.amountCents) return { text: t('assistantInvalidAmount') };
    const sts = stsNow(ctx);
    if (sts.status !== 'ok') return { text: t('assistantNoData') };
    if (args.amountCents <= sts.safeToSpendCents && sts.safeToSpendCents >= 0) {
      const after = sts.safeToSpendCents - args.amountCents;
      return {
        text: t('assistantAffordYes', {
          v: fmt(ctx, args.amountCents),
          v2: fmt(ctx, after),
          v3: fmt(ctx, Math.floor(after / sts.days)),
        }),
      };
    }
    return {
      text: t('assistantAffordNo', {
        v: fmt(ctx, Math.max(0, args.amountCents - sts.safeToSpendCents)),
      }),
    };
  }

  if (intent === 'subs') {
    if (!args.amountCents) return { text: t('assistantInvalidAmount') };
    const capacity = savingsCapacity(ctx.profile);
    const goalsTotal = allocatedGoalTotal(allocateGoals(ctx.goals, capacity));
    const free = capacity - goalsTotal;
    if (args.amountCents <= free) {
      return {
        text: t('assistantSubsYes', {
          v: fmt(ctx, args.amountCents),
          f: fmt(ctx, free - args.amountCents),
        }),
      };
    }
    return {
      text: t('assistantSubsNo', {
        v: fmt(ctx, args.amountCents),
        d: fmt(ctx, args.amountCents - free),
        f: fmt(ctx, Math.max(0, free)),
      }),
    };
  }

  if (intent === 'whatIf') {
    if (!args.amountCents) return { text: t('assistantInvalidAmount') };
    const sts = stsNow(ctx);
    if (sts.status !== 'ok') return { text: t('assistantNoData') };
    const capacity = savingsCapacity(ctx.profile);
    const before = allocateGoals(ctx.goals, capacity);
    const after = allocateGoals(ctx.goals, capacity + args.amountCents);
    const increase = allocatedGoalTotal(after) - allocatedGoalTotal(before);
    const stsAfter = sts.safeToSpendCents - Math.round((increase / 30) * sts.days);
    return {
      text: `${t('assistantWhatIfIntro', { v: fmt(ctx, args.amountCents) })}\n${t(
        'assistantWhatIfLine',
        { g: fmt(ctx, increase), s: fmt(ctx, stsAfter) },
      )}`,
    };
  }

  if (intent === 'income') {
    if (!args.amountCents) return { text: t('assistantInvalidAmount') };
    const simulated: Profile = { ...ctx.profile, monthlyIncomeCents: args.amountCents };
    const capacity = savingsCapacity(simulated);
    const allocation = allocateGoals(ctx.goals, capacity);
    const sts = safeToSpend(simulated, ctx.transactions, ctx.goals, ctx.budgets, ctx.bills);
    return {
      text: `${t('assistantIncomeIntro', { v: fmt(ctx, args.amountCents) })}\n${t(
        'assistantIncomeLine',
        {
          cap: fmt(ctx, capacity),
          g: fmt(ctx, allocatedGoalTotal(allocation)),
          s: sts.status === 'ok' ? fmt(ctx, sts.safeToSpendCents) : '—',
        },
      )}`,
    };
  }

  // set / reduce a category limit → a proposal the user must confirm
  if (intent === 'set' || intent === 'reduce') {
    if (!args.categoryId) return { text: t('assistantPick') };
    if (!args.amountCents) return { text: t('assistantInvalidAmount') };
    const category = EXPENSE_CATEGORIES.find((item) => item.id === args.categoryId);
    if (!category) return { text: t('assistantPick') };
    const current = ctx.budgets[args.categoryId] ?? 0;
    if (intent === 'reduce' && current <= 0) {
      return { text: t('assistantCatNoLimit', { c: categoryName(category.id, ctx.locale) }) };
    }

    const newLimitCents =
      intent === 'set' ? args.amountCents : Math.max(0, current - args.amountCents);
    const nextBudgets = { ...ctx.budgets };
    if (newLimitCents <= 0) delete nextBudgets[args.categoryId];
    else nextBudgets[args.categoryId] = newLimitCents;

    const before = stsNow(ctx);
    const after = safeToSpend(
      ctx.profile,
      ctx.transactions,
      ctx.goals,
      nextBudgets,
      ctx.bills,
    );
    const name = categoryName(category.id, ctx.locale);
    return {
      text:
        intent === 'set'
          ? t('assistantSetIntro', { c: name, v: fmt(ctx, args.amountCents) })
          : t('assistantReduceIntro', { c: name, v: fmt(ctx, args.amountCents) }),
      proposal: {
        categoryId: category.id,
        newLimitCents: newLimitCents <= 0 ? null : newLimitCents,
        title: t('assistantProposalTitle', { c: name }),
        beforeSts: before.status === 'ok' ? before.safeToSpendCents : null,
        afterSts: after.status === 'ok' ? after.safeToSpendCents : null,
      },
    };
  }

  return didNotCatch(ctx);
}

/** Parses free text into one of the supported intents. */
export function answerFreeText(raw: string, ctx: AssistantContext): AssistantReply {
  const text = ` ${raw.toLowerCase().replace(/,/g, '.').replace(/\s+/g, ' ').trim()} `;
  const has = (words: string[]) => words.some((word) => text.includes(word));

  const amountMatch = text.match(/(\d+(?:\.\d{1,2})?)/);
  const amountCents = amountMatch
    ? Math.round(Number(amountMatch[1]) * moneyDivisor(ctx.currency))
    : undefined;
  const categoryId = detectCategory(text) ?? undefined;
  const goalId = detectGoal(text, ctx.goals) ?? undefined;

  if (has(['help', 'помощ', 'aide', 'команд'])) return answerIntent('help', {}, ctx);
  if (has(['what if', 'что если', 'а если', 'et si', 'que se passerait'])) {
    return answerIntent('whatIf', { amountCents }, ctx);
  }
  if (has(['left', 'остал', 'reste'])) {
    return answerIntent('catLeft', { categoryId }, ctx);
  }
  if (has(['reduce', 'lower', 'cut', 'уменьш', 'снизь', 'сократ', 'réduis', 'baisse', 'diminue'])) {
    return answerIntent('reduce', { amountCents, categoryId }, ctx);
  }
  if (has(['set ', 'установ', 'постав', 'сделай', 'лимит', 'mets', 'fixe', 'définis'])) {
    return answerIntent('set', { amountCents, categoryId }, ctx);
  }
  if (has(['subscription', 'подписк', 'abonnement'])) {
    return answerIntent('subs', { amountCents }, ctx);
  }
  if (has(['afford', 'can i buy', 'позволит', 'хватит', 'купить', 'acheter', 'puis-je'])) {
    return answerIntent('afford', { amountCents }, ctx);
  }
  if (has(['when', 'когда', 'quand'])) {
    return answerIntent('goalWhen', { goalId }, ctx);
  }
  if (has(['goals', 'цел', 'objectif'])) return answerIntent('goals', {}, ctx);
  if (has(['income', 'доход', 'revenu'])) return answerIntent('income', { amountCents }, ctx);
  if (has(['top', 'most', 'больше всего', 'где я потратил', 'où j'])) {
    return answerIntent('top', {}, ctx);
  }
  if (has(['spent', 'потрат', 'расход', 'dépens', 'depens'])) {
    return answerIntent('spent', {}, ctx);
  }
  if (
    has([
      'safe to spend',
      'сколько можно тратить',
      'можно тратить',
      'how much can i spend',
      'combien puis-je',
      'combien je peux',
      'combien dépenser',
    ])
  ) {
    return answerIntent('sts', {}, ctx);
  }

  return didNotCatch(ctx);
}
