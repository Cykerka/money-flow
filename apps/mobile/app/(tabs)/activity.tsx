import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '../../src/components/ui/AppText';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { EmptyState } from '../../src/components/ui/EmptyState';
import { Input } from '../../src/components/ui/Input';
import { Reveal } from '../../src/components/ui/Reveal';
import { Screen } from '../../src/components/ui/Screen';
import { Segmented } from '../../src/components/ui/Segmented';
import { TransactionRow } from '../../src/components/TransactionRow';
import { TransactionSheet } from '../../src/components/TransactionSheet';
import { ALL_CATEGORIES, categoryName } from '../../src/constants/categories';
import { useT, useI18nStore } from '../../src/i18n';
import { useDataStore, type LocalTransaction } from '../../src/store/data';
import { useSettingsStore } from '../../src/store/settings';
import { useTheme } from '../../src/theme';
import { todayISO, yesterdayISO } from '../../src/utils/dates';
import { formatMoney } from '../../src/utils/format';
import { formatDateLabel, monthTotals } from '../../src/utils/finance';

type TxFilter = 'all' | 'income' | 'expense';

/**
 * Activity — searchable, filterable history grouped by day, with month totals
 * and a net figure. Every row can be deleted; additions go through the same
 * transaction sheet used on Home.
 */
export default function ActivityScreen() {
  const { theme } = useTheme();
  const t = useT();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);
  const transactions = useDataStore((s) => s.transactions);
  const deleteTransaction = useDataStore((s) => s.deleteTransaction);

  const [sheet, setSheet] = useState<'income' | 'expense' | null>(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TxFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const totals = monthTotals(transactions);
  const net = totals.incomeCents - totals.expenseCents;
  const sorted = [...transactions].sort(
    (a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt - a.createdAt,
  );

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = sorted.filter((tx) => {
    if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
    if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
    if (!normalizedQuery) return true;
    const note = (tx.note ?? '').toLowerCase();
    const category = categoryName(tx.categoryId, locale).toLowerCase();
    return note.includes(normalizedQuery) || category.includes(normalizedQuery);
  });

  const groups: Array<{ date: string; items: LocalTransaction[] }> = [];
  for (const tx of filtered) {
    const last = groups[groups.length - 1];
    if (last && last.date === tx.occurredAt) last.items.push(tx);
    else groups.push({ date: tx.occurredAt, items: [tx] });
  }

  const confirmDelete = (tx: LocalTransaction) => {
    Alert.alert(t('txDeleteConfirmTitle'), t('txDeleteConfirmBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => deleteTransaction(tx.id) },
    ]);
  };

  const dayLabel = (iso: string) =>
    iso === todayISO() ? t('txToday') : iso === yesterdayISO() ? t('txYesterday') : formatDateLabel(iso, locale);

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="title">{t('activityTitle')}</AppText>
          <AppText variant="caption" color="secondary">
            {t('activityHistory', { n: transactions.length })}
          </AppText>
        </View>
      </View>

      <Reveal delay={40}>
        <Card accent style={styles.summary}>
          <SummaryCell label={t('txMonthIncome')} value={formatMoney(totals.incomeCents, currency, locale)} tone={theme.colors.success} />
          <View style={[styles.summaryDivider, { backgroundColor: theme.colors.border }]} />
          <SummaryCell label={t('txMonthExpense')} value={formatMoney(totals.expenseCents, currency, locale)} tone={theme.colors.danger} />
          <View style={[styles.summaryDivider, { backgroundColor: theme.colors.border }]} />
          <SummaryCell
            label={t('activityNet')}
            value={formatMoney(net, currency, locale)}
            tone={net < 0 ? theme.colors.danger : theme.colors.primary}
          />
        </Card>
      </Reveal>

      <View style={styles.actions}>
        <Button
          label={t('activityAddIncome')}
          variant="secondary"
          onPress={() => setSheet('income')}
          style={styles.action}
        />
        <Button label={t('activityAddExpense')} onPress={() => setSheet('expense')} style={styles.action} />
      </View>

      <Input
        label={t('activitySearch')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('activitySearchPlaceholder')}
        autoCapitalize="none"
        autoCorrect={false}
      />

      <View style={styles.filters}>
        <Segmented<TxFilter>
          segments={[
            { value: 'all', label: t('activityAll') },
            { value: 'income', label: t('activityIncome') },
            { value: 'expense', label: t('activityExpense') },
          ]}
          value={typeFilter}
          onChange={setTypeFilter}
          testID="activity-type-filter"
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryChips}>
        <CategoryChip
          label={t('activityAllCats')}
          active={categoryFilter === 'all'}
          onPress={() => setCategoryFilter('all')}
        />
        {ALL_CATEGORIES.map((category) => (
          <CategoryChip
            key={category.id}
            label={category.name[locale]}
            active={categoryFilter === category.id}
            onPress={() => setCategoryFilter(category.id)}
          />
        ))}
      </ScrollView>

      {transactions.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title={t('txEmptyTitle')}
          description={t('txEmptyDesc')}
          footer={
            <View style={styles.emptyActions}>
              <Button
                label={t('activityAddIncome')}
                variant="secondary"
                onPress={() => setSheet('income')}
                style={styles.action}
              />
              <Button label={t('activityAddExpense')} onPress={() => setSheet('expense')} style={styles.action} />
            </View>
          }
        />
      ) : filtered.length === 0 ? (
        <Card style={styles.emptyFilter}>
          <AppText variant="caption" color="secondary" center>
            {t('activityEmptySearch')}
          </AppText>
        </Card>
      ) : (
        <View style={styles.groups}>
          {groups.map((group, index) => {
            const dayNet = group.items.reduce(
              (sum, tx) => sum + (tx.type === 'income' ? tx.amountCents : -tx.amountCents),
              0,
            );
            return (
              <Reveal key={group.date} delay={Math.min(80 + index * 45, 260)}>
                <View style={styles.group}>
                <View style={styles.groupHeader}>
                  <AppText variant="label" color="secondary">
                    {dayLabel(group.date)}
                  </AppText>
                  <AppText variant="caption" color={dayNet < 0 ? 'danger' : 'success'}>
                    {dayNet < 0 ? '−' : '+'}
                    {formatMoney(Math.abs(dayNet), currency, locale)}
                  </AppText>
                </View>
                <Card style={styles.groupCard}>
                  {group.items.map((tx, index) => (
                    <TransactionRow
                      key={tx.id}
                      tx={tx}
                      last={index === group.items.length - 1}
                      onDelete={() => confirmDelete(tx)}
                    />
                  ))}
                  </Card>
                </View>
              </Reveal>
            );
          })}
        </View>
      )}

      <TransactionSheet
        visible={sheet !== null}
        type={sheet ?? 'expense'}
        onClose={() => setSheet(null)}
      />
    </Screen>
  );
}

function SummaryCell({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <View style={styles.summaryItem}>
      <AppText variant="body" style={[styles.summaryValue, { color: tone }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
      <AppText variant="small" color="secondary" numberOfLines={2}>
        {label}
      </AppText>
    </View>
  );
}

function CategoryChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.categoryChip,
        {
          borderColor: active ? theme.colors.primary : theme.colors.border,
          backgroundColor: active ? 'rgba(242,193,78,0.10)' : theme.colors.cardRaised,
        },
      ]}
    >
      <AppText variant="caption" style={{ color: active ? theme.colors.primary : theme.colors.text }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  headerText: { flex: 1, gap: 4 },
  summary: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  summaryItem: { flex: 1, gap: 3 },
  summaryValue: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  summaryDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  categoryChips: { gap: 8, paddingVertical: 2, paddingRight: 8 },
  categoryChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: 'center',
  },
  emptyActions: { flexDirection: 'row', gap: 10 },
  emptyFilter: { alignItems: 'center', justifyContent: 'center', minHeight: 100 },
  groups: { gap: 14 },
  group: { gap: 6 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  groupCard: { paddingVertical: 2 },
});
