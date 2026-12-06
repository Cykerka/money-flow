import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { AnimatedNumber } from '../src/components/ui/AnimatedNumber';
import { AppText } from '../src/components/ui/AppText';
import { Button } from '../src/components/ui/Button';
import { Card } from '../src/components/ui/Card';
import { Chip } from '../src/components/ui/Chip';
import { Reveal } from '../src/components/ui/Reveal';
import { Screen } from '../src/components/ui/Screen';
import { BillSheet } from '../src/components/BillSheet';
import { useT, useI18nStore } from '../src/i18n';
import { useDataStore, type LocalBill } from '../src/store/data';
import { useSettingsStore } from '../src/store/settings';
import { useTheme } from '../src/theme';
import { safeToSpend } from '../src/utils/engine';
import { formatMoney } from '../src/utils/format';
import { formatDateLabel } from '../src/utils/finance';

/**
 * Safe to Spend detail — the full derivation:
 *   STS = balance − upcoming bills − planned goal savings − remaining limits.
 * Recorded transactions are already inside the balance, so only unpaid bills
 * and unspent limits are subtracted (no double counting).
 */
export default function SafeToSpendScreen() {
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
  const deleteBill = useDataStore((s) => s.deleteBill);
  const toggleBillPaid = useDataStore((s) => s.toggleBillPaid);

  const [billOpen, setBillOpen] = useState(false);

  const sts = safeToSpend(profile, transactions, goals, budgets, bills);
  const counted = new Set(sts.status === 'ok' ? sts.upcoming.map((bill) => bill.id) : []);
  const sortedBills = [...bills].sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt - b.createdAt,
  );

  const confirmDelete = (bill: LocalBill) => {
    Alert.alert(t('stsBillDelete'), t('stsBillDeleteBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => deleteBill(bill.id) },
    ]);
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('cancel')}
          hitSlop={8}
          style={[styles.back, { borderColor: theme.colors.border }]}
        >
          <Ionicons name="arrow-back" size={20} color={theme.colors.text} />
        </Pressable>
        <AppText variant="title" style={styles.headerTitle}>
          {t('stsTitle')}
        </AppText>
        <Pressable
          onPress={() => setBillOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t('stsAddBill')}
          hitSlop={8}
          style={[styles.back, { borderColor: theme.colors.border }]}
        >
          <Ionicons name="add" size={22} color={theme.colors.primary} />
        </Pressable>
      </View>

      <AppText variant="caption" color="secondary">
        {t('stsIntro')}
      </AppText>

      <Reveal delay={40}>
        <Card accent style={styles.hero}>
          <AppText variant="label" color="secondary">
          {t('stsSafe')}
        </AppText>
        {sts.status === 'ok' ? (
          <>
            <AnimatedNumber
              cents={sts.safeToSpendCents}
              currency={currency}
              color={sts.safeToSpendCents < 0 ? theme.colors.danger : theme.colors.primary}
            />
            <View style={styles.metrics}>
              <Metric label={t('stsPerDay')} value={formatMoney(Math.max(0, sts.dailyCents), currency, locale)} />
              <View style={[styles.dividerV, { backgroundColor: theme.colors.border }]} />
              <Metric label={t('stsPerWeek')} value={formatMoney(Math.max(0, sts.weeklyCents), currency, locale)} />
              <View style={[styles.dividerV, { backgroundColor: theme.colors.border }]} />
              <Metric label={t('stsPerMonth')} value={formatMoney(Math.max(0, sts.monthlyCents), currency, locale)} />
            </View>
            <View style={styles.metaRow}>
              <AppText variant="caption" color="secondary">
                {t('stsNextIncome')}: {formatDateLabel(sts.nextIncomeDate, locale)}
              </AppText>
              <AppText variant="caption" color="secondary">
                {sts.days === 1 ? t('stsDaysLeftOne') : t('stsDaysLeft', { n: sts.days })}
              </AppText>
            </View>
            {sts.safeToSpendCents < 0 ? (
              <AppText variant="caption" color="danger">
                {t('stsOver', { v: formatMoney(Math.abs(sts.safeToSpendCents), currency, locale) })}
              </AppText>
            ) : null}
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

      {sts.status === 'ok' ? (
        <Reveal delay={90}>
          <Card style={styles.card}>
            <AppText variant="heading">{t('stsHow')}</AppText>
          <BreakdownRow label={t('stsBalanceRow')} value={formatMoney(sts.balanceCents, currency, locale)} />
          <BreakdownRow
            label={t('stsBillsRow', { n: sts.upcoming.length })}
            value={`− ${formatMoney(sts.billsCents, currency, locale)}`}
            tone="danger"
          />
          <BreakdownRow
            label={t('stsGoalsRow')}
            value={`− ${formatMoney(sts.goalSavingsCents, currency, locale)}`}
            tone="warning"
          />
          <BreakdownRow
            label={t('stsBudgetsRow')}
            value={`− ${formatMoney(sts.budgetRemainingCents, currency, locale)}`}
            tone="secondary"
          />
          <View style={[styles.divider, { backgroundColor: theme.colors.borderStrong }]} />
          <BreakdownRow
            label={t('stsEqualsRow')}
            value={formatMoney(sts.safeToSpendCents, currency, locale)}
            strong
            tone={sts.safeToSpendCents < 0 ? 'danger' : 'primary'}
          />
            <AppText variant="caption" color="secondary">
              {t('stsBreakdownHint')}
            </AppText>
          </Card>
        </Reveal>
      ) : null}

      <Reveal delay={140}>
        <Card style={styles.card}>
          <View style={styles.sectionHeader}>
            <AppText variant="heading">{t('stsAllBills')}</AppText>
          <Button label={t('stsAddBill')} variant="secondary" onPress={() => setBillOpen(true)} style={styles.smallButton} />
        </View>
        {sortedBills.length === 0 ? (
          <AppText variant="caption" color="secondary">
            {t('stsNoBills')}
          </AppText>
        ) : (
          sortedBills.map((bill, index) => {
            const inPeriod = counted.has(bill.id);
            return (
              <View
                key={bill.id}
                style={[
                  styles.billRow,
                  index < sortedBills.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: theme.colors.border,
                  },
                ]}
              >
                <Pressable
                  onPress={() => toggleBillPaid(bill.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: bill.paid }}
                  accessibilityLabel={bill.paid ? t('stsBillPaid') : t('stsBillUnpaid')}
                  hitSlop={10}
                  style={[
                    styles.checkbox,
                    {
                      borderColor: bill.paid ? theme.colors.success : theme.colors.borderStrong,
                      backgroundColor: bill.paid ? 'rgba(98,217,154,0.12)' : 'transparent',
                    },
                  ]}
                >
                  {bill.paid ? <Ionicons name="checkmark" size={16} color={theme.colors.success} /> : null}
                </Pressable>
                <View style={styles.billBody}>
                  <AppText
                    variant="body"
                    numberOfLines={1}
                    style={bill.paid ? { textDecorationLine: 'line-through', color: theme.colors.textTertiary } : undefined}
                  >
                    {bill.name}
                  </AppText>
                  <View style={styles.billMeta}>
                    <AppText variant="caption" color="secondary">
                      {formatDateLabel(bill.dueDate, locale)}
                    </AppText>
                    {!bill.paid ? (
                      <Chip
                        label={inPeriod ? t('stsBillCounted') : t('stsBillLater')}
                        tone={inPeriod ? 'primary' : 'neutral'}
                      />
                    ) : (
                      <Chip label={t('stsBillPaid')} tone="success" />
                    )}
                  </View>
                </View>
                <AppText
                  variant="body"
                  color={bill.paid ? 'tertiary' : inPeriod ? 'danger' : 'secondary'}
                  style={styles.billAmount}
                  numberOfLines={1}
                >
                  {formatMoney(bill.amountCents, currency, locale)}
                </AppText>
                <Pressable
                  onPress={() => confirmDelete(bill)}
                  accessibilityRole="button"
                  accessibilityLabel={t('delete')}
                  hitSlop={8}
                  style={styles.delete}
                >
                  <Ionicons name="trash-outline" size={18} color={theme.colors.textTertiary} />
                </Pressable>
              </View>
            );
          })
          )}
        </Card>
      </Reveal>

      <BillSheet visible={billOpen} onClose={() => setBillOpen(false)} />
    </Screen>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <AppText
        variant="body"
        style={styles.metricValue}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {value}
      </AppText>
      <AppText variant="small" color="secondary">
        {label}
      </AppText>
    </View>
  );
}

function BreakdownRow({
  label,
  value,
  strong,
  tone = 'text',
}: {
  label: string;
  value: string;
  strong?: boolean;
  tone?: 'text' | 'primary' | 'secondary' | 'danger' | 'warning';
}) {
  return (
    <View style={styles.breakdownRow}>
      <AppText variant={strong ? 'body' : 'caption'} color={strong ? 'text' : 'secondary'} style={styles.breakdownLabel}>
        {label}
      </AppText>
      <AppText
        variant={strong ? 'heading' : 'body'}
        color={tone}
        style={[styles.breakdownValue, strong && styles.strongValue]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.72}
      >
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerTitle: { flex: 1 },
  back: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { gap: 10 },
  metrics: { flexDirection: 'row', alignItems: 'stretch', marginTop: 4 },
  metric: { flex: 1, gap: 2, paddingHorizontal: 4 },
  metricValue: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  dividerV: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  noIncome: { gap: 12, marginTop: 4 },
  card: { gap: 12 },
  breakdownRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  breakdownLabel: { flex: 1 },
  breakdownValue: { fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'right' },
  strongValue: { fontWeight: '700' },
  divider: { height: StyleSheet.hairlineWidth },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  smallButton: { paddingHorizontal: 12 },
  billRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, minHeight: 58 },
  checkbox: { width: 28, height: 28, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  billBody: { flex: 1, gap: 4 },
  billMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  billAmount: { fontWeight: '600', flexShrink: 1 },
  delete: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
});
