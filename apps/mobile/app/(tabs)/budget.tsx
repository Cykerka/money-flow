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
import { BudgetLimitSheet } from '../../src/components/BudgetLimitSheet';
import { CategoryIcon } from '../../src/components/CategoryIcon';
import { categoryName } from '../../src/constants/categories';
import { useT, useI18nStore } from '../../src/i18n';
import { useDataStore } from '../../src/store/data';
import { useSettingsStore } from '../../src/store/settings';
import { useTheme } from '../../src/theme';
import {
  allocatedGoalTotal,
  allocateGoals,
  budgetStatus,
  emergencyCents,
  savingsCapacity,
} from '../../src/utils/engine';
import { formatMoney } from '../../src/utils/format';
import { totalLimitsCents } from '../../src/utils/finance';

/**
 * Budget — monthly limits plus the allocation that makes them affordable:
 * income − emergency reserve = capacity; goals take their allocated share;
 * what remains is available for category limits. Status chips, totals and the
 * distribution bar update automatically as transactions are recorded.
 */
export default function BudgetScreen() {
  const { theme } = useTheme();
  const t = useT();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);
  const profile = useDataStore((s) => s.profile);
  const transactions = useDataStore((s) => s.transactions);
  const budgets = useDataStore((s) => s.budgets);
  const goals = useDataStore((s) => s.goals);
  const removeBudget = useDataStore((s) => s.removeBudget);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);

  const statuses = budgetStatus(transactions, budgets);
  const totalLimits = totalLimitsCents(budgets);
  const totalSpent = statuses.reduce((sum, item) => sum + item.spentCents, 0);
  const totalLeft = statuses.reduce((sum, item) => sum + Math.max(0, item.remainingCents), 0);
  const totalOver = statuses.reduce((sum, item) => sum + Math.max(0, -item.remainingCents), 0);
  const overCount = statuses.filter((item) => item.status === 'over').length;

  const capacity = savingsCapacity(profile);
  const emergency = emergencyCents(profile);
  const goalsAllocated = allocatedGoalTotal(allocateGoals(goals, capacity));
  const forCategories = capacity - goalsAllocated;
  const freeReserve = forCategories - totalLimits;

  const openAdd = () => {
    setEditCategoryId(null);
    setSheetVisible(true);
  };

  const openEdit = (categoryId: string) => {
    setEditCategoryId(categoryId);
    setSheetVisible(true);
  };

  const confirmRemove = (categoryId: string) => {
    Alert.alert(t('budgetRemoveConfirmTitle'), t('budgetRemoveConfirmBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => removeBudget(categoryId) },
    ]);
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="title">{t('budgetTitle')}</AppText>
          <AppText variant="caption" color="secondary">
            {t('budgetIntro')}
          </AppText>
        </View>
        <Button
          label={t('budgetAddLimit')}
          icon={<Ionicons name="add" size={18} color={theme.colors.primaryText} />}
          onPress={openAdd}
          style={styles.headerButton}
        />
      </View>

      <Reveal delay={40}>
        <Card accent style={styles.card}>
          <AppText variant="heading">{t('budgetAllocTitle')}</AppText>
        <AllocationRow label={t('budgetIncome')} value={formatMoney(profile.monthlyIncomeCents, currency, locale)} />
        <AllocationRow label={t('budgetEmergency')} value={`− ${formatMoney(emergency, currency, locale)}`} tone="warning" />
        <View style={[styles.divider, { backgroundColor: theme.colors.borderStrong }]} />
        <AllocationRow label={t('budgetCapacity')} value={formatMoney(capacity, currency, locale)} strong tone="primary" />
        <AllocationRow
          label={t('budgetGoalsAllocated')}
          value={`− ${formatMoney(goalsAllocated, currency, locale)}`}
          tone="secondary"
        />
        <AllocationRow
          label={t('budgetForCategories')}
          value={formatMoney(forCategories, currency, locale)}
          strong
        />
        <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
        <AllocationRow label={t('budgetLimitsTotal')} value={formatMoney(totalLimits, currency, locale)} />
        <AllocationRow
          label={t('budgetFree')}
          value={formatMoney(freeReserve, currency, locale)}
          tone={freeReserve < 0 ? 'danger' : 'success'}
          strong
        />
        {freeReserve < 0 ? (
          <AppText variant="caption" color="danger">
            {t('budgetLimitsExceed', { v: formatMoney(-freeReserve, currency, locale) })}
          </AppText>
          ) : null}
        </Card>
      </Reveal>

      {statuses.length > 0 ? (
        <Reveal delay={90}>
          <View style={styles.statGrid}>
            <Stat label={t('budgetStatsLimits')} value={formatMoney(totalLimits, currency, locale)} tone="primary" />
            <Stat label={t('budgetStatsSpent')} value={formatMoney(totalSpent, currency, locale)} tone="danger" />
            <Stat label={t('budgetStatsLeft')} value={formatMoney(totalLeft, currency, locale)} tone="success" />
            <Stat
              label={t('budgetStatsOver')}
              value={formatMoney(totalOver, currency, locale)}
              tone={totalOver > 0 ? 'danger' : 'secondary'}
            />
          </View>
        </Reveal>
      ) : null}

      {statuses.length === 0 ? (
        <EmptyState
          icon="pie-chart-outline"
          title={t('budgetEmptyTitle')}
          description={t('budgetEmptyDesc2')}
          footer={<Button label={t('budgetAddLimit')} onPress={openAdd} />}
        />
      ) : (
        <>
          <Reveal delay={140}>
            <Card style={styles.card}>
              <View style={styles.sectionHeader}>
                <AppText variant="heading">{t('budgetDistribution')}</AppText>
              <Chip
                label={overCount > 0 ? t('budgetOverCount', { n: overCount }) : t('budgetOnTrack')}
                tone={overCount > 0 ? 'danger' : 'success'}
              />
            </View>
            {statuses.map((item) => {
              const share = totalLimits > 0 ? item.limitCents / totalLimits : 0;
              return (
                <View key={item.categoryId} style={styles.distributionRow}>
                  <View style={styles.distributionTop}>
                    <AppText variant="caption" color="secondary" numberOfLines={1} style={styles.distributionName}>
                      {categoryName(item.categoryId, locale)}
                    </AppText>
                    <AppText variant="caption" color="secondary">
                      {Math.round(share * 100)}%
                    </AppText>
                  </View>
                  <ProgressBar value={share} height={6} />
                </View>
              );
            })}
            </Card>
          </Reveal>

          <Reveal delay={190}>
            <Card style={styles.listCard}>
            {statuses.map((item, index) => {
              const over = item.remainingCents < 0;
              const tone = over ? 'danger' : item.status === 'warning' ? 'warning' : 'primary';
              return (
                <View
                  key={item.categoryId}
                  style={[
                    styles.row,
                    index < statuses.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: theme.colors.border,
                    },
                  ]}
                >
                  <CategoryIcon categoryId={item.categoryId} tone={over ? 'danger' : 'primary'} />
                  <View style={styles.rowBody}>
                    <View style={styles.rowTop}>
                      <AppText variant="body" numberOfLines={1} style={styles.rowName}>
                        {categoryName(item.categoryId, locale)}
                      </AppText>
                      <Chip
                        label={
                          item.status === 'over'
                            ? t('budgetStatusOver')
                            : item.status === 'warning'
                              ? t('budgetStatusWarn')
                              : item.status === 'unused'
                                ? t('budgetStatusUnused')
                                : t('budgetStatusOk')
                        }
                        tone={
                          item.status === 'over'
                            ? 'danger'
                            : item.status === 'warning'
                              ? 'warning'
                              : item.status === 'unused'
                                ? 'neutral'
                                : 'success'
                        }
                      />
                    </View>
                    <AppText variant="caption" color="secondary">
                      {t('budgetSpentLbl')} {formatMoney(item.spentCents, currency, locale)} · {t('budgetLimitLbl')}{' '}
                      {formatMoney(item.limitCents, currency, locale)}
                    </AppText>
                    <ProgressBar value={item.usagePct / 100} tone={tone} />
                    <AppText variant="caption" color={over ? 'danger' : 'secondary'}>
                      {over
                        ? t('budgetOver', { v: formatMoney(-item.remainingCents, currency, locale) })
                        : `${t('budgetStatsLeft')} · ${formatMoney(item.remainingCents, currency, locale)}`}
                    </AppText>
                  </View>
                  <View style={styles.rowActions}>
                    <Pressable
                      onPress={() => openEdit(item.categoryId)}
                      accessibilityRole="button"
                      accessibilityLabel={t('budgetEdit')}
                      hitSlop={8}
                      style={styles.iconAction}
                    >
                      <Ionicons name="create-outline" size={18} color={theme.colors.primary} />
                    </Pressable>
                    <Pressable
                      onPress={() => confirmRemove(item.categoryId)}
                      accessibilityRole="button"
                      accessibilityLabel={t('delete')}
                      hitSlop={8}
                      style={styles.iconAction}
                    >
                      <Ionicons name="trash-outline" size={18} color={theme.colors.textTertiary} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
            </Card>
          </Reveal>
        </>
      )}

      <BudgetLimitSheet
        visible={sheetVisible}
        editCategoryId={editCategoryId}
        onClose={() => setSheetVisible(false)}
      />
    </Screen>
  );
}

function AllocationRow({
  label,
  value,
  strong,
  tone = 'text',
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: 'text' | 'primary' | 'secondary' | 'danger' | 'warning' | 'success';
}) {
  return (
    <View style={styles.allocationRow}>
      <AppText variant={strong ? 'body' : 'caption'} color={strong ? 'text' : 'secondary'} style={styles.allocationLabel}>
        {label}
      </AppText>
      <AppText
        variant={strong ? 'heading' : 'body'}
        color={tone}
        style={styles.allocationValue}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  headerText: { flex: 1, gap: 4 },
  headerButton: { paddingHorizontal: 12 },
  card: { gap: 10 },
  allocationRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  allocationLabel: { flex: 1 },
  allocationValue: { fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'right' },
  divider: { height: StyleSheet.hairlineWidth },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  distributionRow: { gap: 4 },
  distributionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  distributionName: { flex: 1 },
  listCard: { paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, minHeight: 84 },
  rowBody: { flex: 1, gap: 6 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  rowName: { flexShrink: 1 },
  rowActions: { gap: 2 },
  iconAction: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
