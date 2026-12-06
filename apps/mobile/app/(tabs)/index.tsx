import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { AnimatedNumber } from '../../src/components/ui/AnimatedNumber';
import { AppText } from '../../src/components/ui/AppText';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Chip } from '../../src/components/ui/Chip';
import { ProgressBar } from '../../src/components/ui/ProgressBar';
import { Reveal } from '../../src/components/ui/Reveal';
import { Screen } from '../../src/components/ui/Screen';
import { Stat } from '../../src/components/ui/Stat';
import { CurrencySheet } from '../../src/components/CurrencySheet';
import { TransactionRow } from '../../src/components/TransactionRow';
import { TransactionSheet } from '../../src/components/TransactionSheet';
import { categoryName } from '../../src/constants/categories';
import { useAndroidBack } from '../../src/hooks/useAndroidBack';
import { useT, useI18nStore } from '../../src/i18n';
import { CURRENCIES } from '../../src/i18n/currencies';
import type { TranslationKey } from '../../src/i18n/locales/en';
import { useDataStore } from '../../src/store/data';
import { useSettingsStore } from '../../src/store/settings';
import { useTheme } from '../../src/theme';
import {
  allocateGoals,
  balanceCents,
  budgetStatus,
  goalProgress,
  safeToSpend,
  savingsCapacity,
  sortActiveGoals,
} from '../../src/utils/engine';
import { formatMoney } from '../../src/utils/format';
import { formatDateLabel, totalSavedCents } from '../../src/utils/finance';

const QUICK_ACTIONS = [
  { key: 'txAddIncomeTitle' as const, icon: 'arrow-down-circle' as const, variant: 'primary' as const },
  { key: 'txAddExpenseTitle' as const, icon: 'arrow-up-circle' as const, variant: 'danger' as const },
  { key: 'goalsNew' as const, icon: 'flag' as const, variant: 'secondary' as const },
  { key: 'tabAssistant' as const, icon: 'chatbubbles' as const, variant: 'ghost' as const },
];

/**
 * Home — the plan at a glance. The hero card is Safe to Spend (the one number
 * that answers "what can I spend?"), followed by goals, budget warnings and
 * recent activity. Every figure is derived from the same deterministic engine
 * used by the detail screens, so nothing can drift.
 */
export default function HomeScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const t = useT();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);
  const profile = useDataStore((s) => s.profile);
  const transactions = useDataStore((s) => s.transactions);
  const goals = useDataStore((s) => s.goals);
  const budgets = useDataStore((s) => s.budgets);
  const bills = useDataStore((s) => s.bills);

  const [curOpen, setCurOpen] = useState(false);
  const [txSheet, setTxSheet] = useState<'income' | 'expense' | null>(null);

  const greeting = greetingKeyForHour(new Date().getHours());
  const sts = safeToSpend(profile, transactions, goals, budgets, bills);
  const balance = balanceCents(profile, transactions, goals);
  const saved = totalSavedCents(goals);
  const allocation = allocateGoals(goals, savingsCapacity(profile));
  const activeGoals = sortActiveGoals(goals).slice(0, 2);
  const allocations = new Map(allocation.allocations.map((item) => [item.goalId, item]));
  const warnings = budgetStatus(transactions, budgets).filter(
    (item) => item.status === 'over' || item.status === 'warning',
  );
  const recent = [...transactions]
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt - a.createdAt)
    .slice(0, 3);

  useAndroidBack(() => doubleBackToExit());

  const onQuickAction = (key: (typeof QUICK_ACTIONS)[number]['key']) => {
    if (key === 'txAddIncomeTitle') setTxSheet('income');
    else if (key === 'txAddExpenseTitle') setTxSheet('expense');
    else if (key === 'goalsNew') router.push('/goals');
    else router.push('/assistant');
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="label" color="primary">
            MONEY FLOW
          </AppText>
          <AppText variant="caption" color="secondary">
            {t(greeting)}
          </AppText>
          <AppText variant="title">{t('homeOverview')}</AppText>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('settings')}
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [
              styles.iconButton,
              { borderColor: theme.colors.border, opacity: pressed ? 0.65 : 1 },
            ]}
            testID="settings-button"
          >
            <Ionicons name="settings-outline" size={20} color={theme.colors.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('currencyLbl')}
            onPress={() => setCurOpen(true)}
            style={({ pressed }) => [
              styles.currencyButton,
              { borderColor: theme.colors.border, opacity: pressed ? 0.65 : 1 },
            ]}
            testID="currency-button"
          >
            <AppText variant="label" color="primary">
              {CURRENCIES[currency]?.symbol ?? currency} {currency}
            </AppText>
          </Pressable>
        </View>
      </View>

      <Reveal delay={40}>
        <Card accent testID="home-sts-card" style={styles.hero}>
          <View style={styles.heroTop}>
          <View style={styles.heroTopLeft}>
            <AppText variant="label" color="secondary">
              {t('homeSts')}
            </AppText>
            <AppText variant="caption" color="tertiary">
              {t('homeStsHint')}
            </AppText>
          </View>
          <Ionicons name="wallet-outline" size={22} color={theme.colors.primary} />
        </View>

        {sts.status === 'ok' ? (
          <>
            <AnimatedNumber
              cents={sts.safeToSpendCents}
              currency={currency}
              color={sts.safeToSpendCents < 0 ? theme.colors.danger : theme.colors.primary}
            />
            <View style={styles.metricsRow}>
              <MiniMetric
                label={t('stsPerDay')}
                value={formatMoney(Math.max(0, sts.dailyCents), currency, locale)}
                tone={theme.colors.text}
              />
              <View style={[styles.metricDivider, { backgroundColor: theme.colors.border }]} />
              <MiniMetric
                label={t('stsPerWeek')}
                value={formatMoney(Math.max(0, sts.weeklyCents), currency, locale)}
                tone={theme.colors.text}
              />
              <View style={[styles.metricDivider, { backgroundColor: theme.colors.border }]} />
              <MiniMetric
                label={sts.days === 1 ? t('stsDaysLeftOne') : t('stsDaysLeft', { n: sts.days })}
                value={formatDateLabel(sts.nextIncomeDate, locale)}
                tone={theme.colors.textSecondary}
              />
            </View>
            <View style={[styles.breakdownRow, { borderTopColor: theme.colors.border }]}>
              <MiniMetric label={t('stsBills')} value={formatMoney(sts.billsCents, currency, locale)} tone={theme.colors.danger} />
              <MiniMetric label={t('stsGoals')} value={formatMoney(sts.goalSavingsCents, currency, locale)} tone={theme.colors.warning} />
              <MiniMetric label={t('stsBudgets')} value={formatMoney(sts.budgetRemainingCents, currency, locale)} tone={theme.colors.textSecondary} />
            </View>
            {sts.safeToSpendCents < 0 ? (
              <AppText variant="caption" color="danger">
                {t('stsOver', { v: formatMoney(Math.abs(sts.safeToSpendCents), currency, locale) })}
              </AppText>
            ) : null}
            <Pressable
              onPress={() => router.push('/safe-to-spend')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.linkRow, { opacity: pressed ? 0.6 : 1 }]}
            >
              <AppText variant="caption" color="primary">
                {t('stsHow')}
              </AppText>
              <Ionicons name="chevron-forward" size={16} color={theme.colors.primary} />
            </Pressable>
          </>
        ) : (
          <View style={styles.noIncome}>
            <AppText variant="body" color="warning">
              {t('stsNoIncome')}
            </AppText>
            <Button label={t('settingsOpen')} onPress={() => router.push('/settings')} />
          </View>
        )}
        </Card>
      </Reveal>

      <Reveal delay={90}>
        <View style={styles.statRow}>
          <Stat label={t('balanceLbl')} value={formatMoney(balance, currency, locale)} tone="primary" />
          <Stat label={t('homeSaved')} value={formatMoney(saved, currency, locale)} tone="success" />
        </View>
      </Reveal>

      <Reveal delay={140}>
        <View>
          <AppText variant="label" color="secondary" style={styles.sectionLabel}>
            {t('homeQuick')}
          </AppText>
          <View style={styles.quickActions}>
          {QUICK_ACTIONS.map((action) => (
            <Button
              key={action.key}
              label={t(action.key)}
              variant={action.variant}
              icon={<Ionicons name={action.icon} size={18} color={iconColor(action.variant, theme.isDark)} />}
              onPress={() => onQuickAction(action.key)}
              style={styles.quickAction}
            />
          ))}
          </View>
        </View>
      </Reveal>

      <Reveal delay={190}>
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <AppText variant="heading">{t('homeGoals')}</AppText>
          <Pressable onPress={() => router.push('/goals')} hitSlop={8} accessibilityRole="button">
            <AppText variant="caption" color="primary">
              {t('homeOpen')}
            </AppText>
          </Pressable>
        </View>
        {activeGoals.length === 0 ? (
          <View style={styles.emptyBlock}>
            <AppText variant="caption" color="secondary">
              {t('homeNoGoals')}
            </AppText>
            <Button label={t('homeCreateFirst')} variant="secondary" onPress={() => router.push('/goals')} />
          </View>
        ) : (
          activeGoals.map((goal) => {
            const progress = goalProgress(goal);
            const item = allocations.get(goal.id);
            const risk = item ? !item.onTrack : false;
            return (
              <View key={goal.id} style={styles.goalRow}>
                <View style={styles.goalTop}>
                  <AppText variant="body" numberOfLines={1} style={styles.goalName}>
                    {goal.name}
                  </AppText>
                  <Chip
                    label={risk ? t('goalsAtRisk') : t('goalsOnTrack')}
                    tone={risk ? 'warning' : 'success'}
                  />
                </View>
                <ProgressBar value={progress.pct / 100} tone={risk ? 'warning' : 'primary'} />
                <View style={styles.goalBottom}>
                  <AppText variant="caption" color="secondary" style={styles.goalBottomText} numberOfLines={1}>
                    {t('goalsSavedOf', {
                      saved: formatMoney(progress.savedCents, currency, locale),
                      target: formatMoney(goal.targetCents, currency, locale),
                    })}
                  </AppText>
                  <AppText
                    variant="caption"
                    color={risk ? 'warning' : 'primary'}
                    style={styles.goalBottomText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                  >
                    {t('goalsAllocatedMo')}: {formatMoney(item?.monthlyCents ?? 0, currency, locale)}
                  </AppText>
                </View>
              </View>
            );
          })
        )}
        </Card>
      </Reveal>

      <Reveal delay={240}>
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <AppText variant="heading">{t('homeBudgetWarn')}</AppText>
          <Pressable onPress={() => router.push('/budget')} hitSlop={8} accessibilityRole="button">
            <AppText variant="caption" color="primary">
              {t('homeOpen')}
            </AppText>
          </Pressable>
        </View>
        {Object.keys(budgets).length === 0 ? (
          <AppText variant="caption" color="secondary">
            {t('budgetNoLimits')}
          </AppText>
        ) : warnings.length === 0 ? (
          <View style={styles.okRow}>
            <Ionicons name="checkmark-circle" size={18} color={theme.colors.success} />
            <AppText variant="caption" color="success">
              {t('budgetOnTrack')}
            </AppText>
          </View>
        ) : (
          warnings.slice(0, 4).map((item) => (
            <View key={item.categoryId} style={styles.warnRow}>
              <View style={styles.warnText}>
                <AppText variant="body" numberOfLines={1}>
                  {categoryName(item.categoryId, locale)}
                </AppText>
                <AppText variant="caption" color="secondary">
                  {formatMoney(item.spentCents, currency, locale)} / {formatMoney(item.limitCents, currency, locale)}
                </AppText>
              </View>
              <Chip
                label={item.status === 'over' ? t('budgetStatusOver') : t('budgetStatusWarn')}
                tone={item.status === 'over' ? 'danger' : 'warning'}
              />
            </View>
          ))
        )}
        </Card>
      </Reveal>

      <Reveal delay={290}>
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <AppText variant="heading">{t('homeRecent')}</AppText>
          {transactions.length > 0 ? (
            <Pressable onPress={() => router.push('/activity')} hitSlop={8} accessibilityRole="button">
              <AppText variant="caption" color="primary">
                {t('homeAll')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        {recent.length === 0 ? (
          <AppText variant="caption" color="secondary">
            {t('homeNothing')}
          </AppText>
        ) : (
          recent.map((tx, index) => (
            <TransactionRow key={tx.id} tx={tx} last={index === recent.length - 1} />
          ))
        )}
        </Card>
      </Reveal>

      <AppText variant="small" color="tertiary" center style={styles.note}>
        {t('quickNote')}
      </AppText>

      <CurrencySheet visible={curOpen} onClose={() => setCurOpen(false)} />
      <TransactionSheet
        visible={txSheet !== null}
        type={txSheet ?? 'expense'}
        onClose={() => setTxSheet(null)}
      />
    </Screen>
  );
}

function MiniMetric({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <View style={styles.metric}>
      <AppText variant="body" style={[styles.metricValue, { color: tone }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
      <AppText variant="small" color="secondary" numberOfLines={2}>
        {label}
      </AppText>
    </View>
  );
}

function iconColor(variant: (typeof QUICK_ACTIONS)[number]['variant'], isDark: boolean) {
  if (variant === 'primary') return '#1A1407';
  if (variant === 'danger') return '#FF8A93';
  if (variant === 'secondary') return '#F2C14E';
  return isDark ? '#F4EFE6' : '#1A1407';
}

function greetingKeyForHour(hour: number): TranslationKey {
  if (hour < 5) return 'greetingNight';
  if (hour < 12) return 'greetingMorning';
  if (hour < 18) return 'greetingAfternoon';
  return 'greetingEvening';
}

/** Double back to exit — module-level timestamp (survives re-renders). */
let lastBackAt = 0;
function doubleBackToExit(): boolean {
  const now = Date.now();
  if (now - lastBackAt < 2000) return false;
  lastBackAt = now;
  return true;
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerText: { gap: 2, flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currencyButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 48,
    justifyContent: 'center',
  },
  hero: { gap: 10 },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  heroTopLeft: { flex: 1, gap: 2 },
  metricsRow: { flexDirection: 'row', alignItems: 'stretch', marginTop: 4 },
  metric: { flex: 1, gap: 2, paddingHorizontal: 4 },
  metricValue: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  metricDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  breakdownRow: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    marginTop: 2,
  },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 32 },
  noIncome: { gap: 12, marginTop: 4 },
  statRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  sectionLabel: { marginBottom: 8 },
  quickActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickAction: { flexGrow: 1, flexBasis: '46%', minHeight: 64 },
  sectionCard: { gap: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  emptyBlock: { gap: 10 },
  goalRow: { gap: 6 },
  goalTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalName: { flex: 1 },
  goalBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  goalBottomText: { flexShrink: 1 },
  okRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  warnRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  warnText: { flex: 1, gap: 2 },
  note: { marginTop: -4 },
});
