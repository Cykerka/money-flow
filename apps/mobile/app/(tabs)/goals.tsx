import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../src/components/ui/AppText';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Chip } from '../../src/components/ui/Chip';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { ProgressBar } from '../../src/components/ui/ProgressBar';
import { Reveal } from '../../src/components/ui/Reveal';
import { Screen } from '../../src/components/ui/Screen';
import { Stat } from '../../src/components/ui/Stat';
import { GoalContributeSheet, GoalSheet } from '../../src/components/GoalSheets';
import { useT, useI18nStore } from '../../src/i18n';
import { useDataStore, type LocalGoal } from '../../src/store/data';
import { useSettingsStore } from '../../src/store/settings';
import { useTheme } from '../../src/theme';
import {
  allocatedGoalTotal,
  allocateGoals,
  goalProgress,
  savingsCapacity,
  sortActiveGoals,
} from '../../src/utils/engine';
import { formatMoney } from '../../src/utils/format';
import { formatDateLabel, totalSavedCents } from '../../src/utils/finance';

type ContributeMode = 'add' | 'withdraw';

/**
 * Goals — targets with deadlines and priorities. The allocation card shows how
 * the monthly capacity (income − reserve) is split between goals; each card
 * shows the allocated rate, the rate required by its deadline, and the
 * projected completion time. All actions are real: add, withdraw, edit, pause,
 * resume, complete, reopen and delete.
 */
export default function GoalsScreen() {
  const { theme } = useTheme();
  const t = useT();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);
  const profile = useDataStore((s) => s.profile);
  const goals = useDataStore((s) => s.goals);
  const deleteGoal = useDataStore((s) => s.deleteGoal);
  const setGoalStatus = useDataStore((s) => s.setGoalStatus);

  const [createVisible, setCreateVisible] = useState(false);
  const [editGoal, setEditGoal] = useState<LocalGoal | null>(null);
  const [sheetGoal, setSheetGoal] = useState<LocalGoal | null>(null);
  const [sheetMode, setSheetMode] = useState<ContributeMode>('add');

  const capacity = savingsCapacity(profile);
  const allocation = allocateGoals(goals, capacity);
  const allocations = new Map(allocation.allocations.map((item) => [item.goalId, item]));
  const active = sortActiveGoals(goals);
  const allocatedTotal = allocatedGoalTotal(allocation);
  const saved = totalSavedCents(goals);

  const openContribute = (goal: LocalGoal, mode: ContributeMode) => {
    setSheetGoal(goal);
    setSheetMode(mode);
  };

  const confirmDelete = (goal: LocalGoal) => {
    Alert.alert(t('goalsDeleteConfirmTitle'), t('goalsDeleteConfirmBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => deleteGoal(goal.id) },
    ]);
  };

  const complete = (goal: LocalGoal) => {
    Alert.alert(t('goalsCompleteConfirmTitle'), t('goalsCompleteConfirmBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('goalsComplete'), onPress: () => setGoalStatus(goal.id, 'completed') },
    ]);
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="title">{t('goalsTitle')}</AppText>
          <AppText variant="caption" color="secondary">
            {t('goalsIntro')}
          </AppText>
        </View>
        <Button
          label={t('goalsNew')}
          icon={<Ionicons name="add" size={18} color={theme.colors.primaryText} />}
          onPress={() => setCreateVisible(true)}
          style={styles.headerButton}
        />
      </View>

      {goals.length === 0 ? (
        <EmptyState
          icon="flag-outline"
          title={t('goalsEmptyTitle')}
          description={t('goalsEmptyDesc2')}
          footer={<Button label={t('goalsNew')} onPress={() => setCreateVisible(true)} />}
        />
      ) : (
        <>
          <Reveal delay={40}>
            <Card accent style={styles.card}>
              <View style={styles.sectionHeader}>
              <AppText variant="heading">{t('goalsAllocTitle')}</AppText>
              <Chip
                label={
                  allocation.strategy === 'scaled'
                    ? t('goalsStrategyScaled')
                    : allocation.strategy === 'no_capacity'
                      ? t('goalsStrategyNone')
                      : t('goalsStrategyFull')
                }
                tone={allocation.strategy === 'full' ? 'success' : 'warning'}
              />
            </View>
            <View style={styles.statGrid}>
              <Stat label={t('goalsCapacity')} value={formatMoney(capacity, currency, locale)} tone="primary" />
              <Stat label={t('goalsRequired')} value={formatMoney(allocation.requiredTotalCents, currency, locale)} />
              <Stat label={t('goalsAllocatedMo')} value={formatMoney(allocatedTotal, currency, locale)} tone="success" />
              <Stat
                label={t('goalsDeficit')}
                value={formatMoney(allocation.deficitCents, currency, locale)}
                tone={allocation.deficitCents > 0 ? 'danger' : 'secondary'}
              />
            </View>
            <AppText variant="caption" color="secondary">
              {t('goalsAllocHint')}
            </AppText>
            <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
              <View style={styles.totalRow}>
                <AppText variant="caption" color="secondary">
                  {t('goalsTotalSaved')}
                </AppText>
                <AppText variant="heading" color="success">
                  {formatMoney(saved, currency, locale)}
                </AppText>
              </View>
            </Card>
          </Reveal>

          <View style={styles.list}>
            {goals.map((goal, index) => {
              const progress = goalProgress(goal);
              const item = allocations.get(goal.id);
              const done = goal.status === 'completed' || progress.complete;
              const paused = goal.status === 'paused';
              const risk = !done && !paused && item ? !item.onTrack : false;
              const projected = item?.projectedMonths ?? null;
              return (
                <Reveal key={goal.id} delay={Math.min(90 + index * 55, 300)}>
                  <Card style={styles.goalCard}>
                    <View style={styles.goalTop}>
                    <View style={styles.goalNameWrap}>
                      <AppText variant="heading" numberOfLines={1}>
                        {goal.name}
                      </AppText>
                      <View style={styles.chipRow}>
                        <Chip
                          label={
                            done
                              ? t('goalsDone')
                              : paused
                                ? t('goalsPaused')
                                : risk
                                  ? t('goalsAtRisk')
                                  : t('goalsOnTrack')
                          }
                          tone={done ? 'success' : paused ? 'neutral' : risk ? 'warning' : 'success'}
                        />
                        <Chip label={t('goalsPriority', { n: goal.priority })} tone="neutral" />
                        <Chip
                          label={
                            goal.deadline
                              ? t('goalsByDate', { date: formatDateLabel(goal.deadline, locale) })
                              : t('goalsNoDeadline')
                          }
                          tone="neutral"
                        />
                      </View>
                    </View>
                    <Pressable
                      onPress={() => confirmDelete(goal)}
                      accessibilityRole="button"
                      accessibilityLabel={t('delete')}
                      hitSlop={8}
                      style={styles.delete}
                    >
                      <Ionicons name="trash-outline" size={18} color={theme.colors.textTertiary} />
                    </Pressable>
                  </View>

                  <View style={styles.amountRow}>
                    <AppText variant="title" color={done ? 'success' : 'text'}>
                      {formatMoney(progress.savedCents, currency, locale)}
                    </AppText>
                    <AppText variant="caption" color="secondary">
                      {t('goalsOfTarget', { target: formatMoney(goal.targetCents, currency, locale) })}
                    </AppText>
                  </View>
                  <ProgressBar
                    value={progress.pct / 100}
                    tone={done ? 'primary' : risk ? 'warning' : 'primary'}
                  />
                  <View style={styles.progressLabels}>
                    <AppText variant="caption" color={done ? 'success' : 'secondary'}>
                      {done ? t('goalsCompleted') : `${progress.pct}%`}
                    </AppText>
                    <AppText variant="caption" color="secondary">
                      {t('goalsSavedOf', {
                        saved: formatMoney(progress.savedCents, currency, locale),
                        target: formatMoney(goal.targetCents, currency, locale),
                      })}
                    </AppText>
                  </View>

                  <View style={[styles.goalStats, { borderColor: theme.colors.border }]}>
                    <GoalStat
                      label={t('goalsAllocatedMo')}
                      value={formatMoney(item?.monthlyCents ?? 0, currency, locale)}
                      tone={theme.colors.primary}
                    />
                    <GoalStat
                      label={t('goalsRequiredMo')}
                      value={
                        progress.requiredMonthlyCents === null
                          ? t('goalsNoDeadline')
                          : formatMoney(progress.requiredMonthlyCents, currency, locale)
                      }
                      tone={
                        progress.requiredMonthlyCents !== null && (item?.monthlyCents ?? 0) < progress.requiredMonthlyCents
                          ? theme.colors.warning
                          : theme.colors.text
                      }
                      hint={
                        progress.requiredWeeklyCents !== null
                          ? `${t('goalsRequiredWk')}: ${formatMoney(progress.requiredWeeklyCents, currency, locale)}`
                          : undefined
                      }
                    />
                    <GoalStat
                      label={t('goalsProjected')}
                      value={
                        done
                          ? t('goalsDone')
                          : projected === null
                            ? '—'
                            : t('goalsMonths', { n: projected })
                      }
                      tone={risk ? theme.colors.warning : theme.colors.text}
                    />
                  </View>

                  <View style={styles.actions}>
                    <MiniAction
                      icon="add-circle-outline"
                      label={t('goalsAddMoney')}
                      onPress={() => openContribute(goal, 'add')}
                      tone="primary"
                    />
                    <MiniAction
                      icon="arrow-up-circle-outline"
                      label={t('goalsWithdraw')}
                      onPress={() => openContribute(goal, 'withdraw')}
                      disabled={progress.savedCents <= 0}
                    />
                    <MiniAction
                      icon="create-outline"
                      label={t('goalsEdit')}
                      onPress={() => setEditGoal(goal)}
                    />
                    {done ? (
                      <MiniAction
                        icon="refresh-outline"
                        label={t('goalsReopen')}
                        onPress={() => setGoalStatus(goal.id, 'active')}
                      />
                    ) : paused ? (
                      <MiniAction
                        icon="play-outline"
                        label={t('goalsResume')}
                        onPress={() => setGoalStatus(goal.id, 'active')}
                      />
                    ) : (
                      <>
                        <MiniAction
                          icon="pause-outline"
                          label={t('goalsPause')}
                          onPress={() => setGoalStatus(goal.id, 'paused')}
                        />
                        <MiniAction
                          icon="checkmark-done-outline"
                          label={t('goalsComplete')}
                          onPress={() => complete(goal)}
                        />
                      </>
                    )}
                  </View>
                  </Card>
                </Reveal>
              );
            })}
          </View>
        </>
      )}

      <GoalSheet visible={createVisible} onClose={() => setCreateVisible(false)} />
      <GoalSheet visible={editGoal !== null} goal={editGoal} onClose={() => setEditGoal(null)} />
      <GoalContributeSheet
        goal={sheetGoal}
        mode={sheetMode}
        onClose={() => setSheetGoal(null)}
      />
    </Screen>
  );
}

function GoalStat({
  label,
  value,
  tone,
  hint,
}: {
  label: string;
  value: string;
  tone: string;
  hint?: string;
}) {
  return (
    <View style={styles.goalStat}>
      <AppText variant="body" style={[styles.goalStatValue, { color: tone }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
      <AppText variant="small" color="secondary" numberOfLines={2}>
        {label}
      </AppText>
      {hint ? (
        <AppText variant="small" color="tertiary" numberOfLines={1}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

function MiniAction({
  icon,
  label,
  onPress,
  disabled,
  tone = 'text',
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'text' | 'primary';
}) {
  const { theme } = useTheme();
  const color = disabled
    ? theme.colors.textTertiary
    : tone === 'primary'
      ? theme.colors.primary
      : theme.colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={({ pressed }) => [
        styles.miniAction,
        { borderColor: theme.colors.border, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      <Ionicons name={icon} size={16} color={color} />
      <AppText variant="small" style={{ color }} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  headerText: { flex: 1, gap: 4 },
  headerButton: { paddingHorizontal: 12 },
  card: { gap: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  divider: { height: StyleSheet.hairlineWidth },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  list: { gap: 12 },
  goalCard: { gap: 10 },
  goalTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  goalNameWrap: { flex: 1, gap: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  delete: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  progressLabels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  goalStats: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 10,
    gap: 8,
  },
  goalStat: { flex: 1, gap: 2 },
  goalStatValue: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  miniAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    minHeight: 48,
    flexGrow: 1,
    flexBasis: '30%',
  },
});
