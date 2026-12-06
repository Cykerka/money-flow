import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { categoryName } from '../constants/categories';
import { useT, useI18nStore } from '../i18n';
import { useSettingsStore } from '../store/settings';
import type { LocalTransaction } from '../store/data';
import { useTheme } from '../theme';
import { formatMoney } from '../utils/format';
import { formatDateLabel } from '../utils/finance';
import { todayISO, yesterdayISO } from '../utils/dates';
import { AppText } from './ui/AppText';
import { CategoryIcon } from './CategoryIcon';

interface TransactionRowProps {
  tx: LocalTransaction;
  onDelete?: () => void;
  last?: boolean;
}

export function TransactionRow({ tx, onDelete, last }: TransactionRowProps) {
  const { theme } = useTheme();
  const t = useT();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);

  const isIncome = tx.type === 'income';
  const date =
    tx.occurredAt === todayISO()
      ? t('txToday')
      : tx.occurredAt === yesterdayISO()
        ? t('txYesterday')
        : formatDateLabel(tx.occurredAt, locale);

  return (
    <View
      style={[
        styles.row,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.border },
      ]}
    >
      <CategoryIcon categoryId={tx.categoryId} tone={isIncome ? 'success' : 'danger'} />
      <View style={styles.body}>
        <AppText variant="body" numberOfLines={1}>
          {categoryName(tx.categoryId, locale)}
        </AppText>
        <AppText variant="caption" color="secondary" numberOfLines={1}>
          {tx.note ? `${tx.note} · ${date}` : date}
        </AppText>
      </View>
      <AppText
        variant="body"
        color={isIncome ? 'success' : 'danger'}
        style={styles.amount}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.72}
      >
        {isIncome ? '+' : '−'}
        {formatMoney(tx.amountCents, currency, locale)}
      </AppText>
      {onDelete ? (
        <Pressable
          onPress={onDelete}
          accessibilityRole="button"
          accessibilityLabel={t('delete')}
          hitSlop={8}
          style={({ pressed }) => [styles.delete, { opacity: pressed ? 0.6 : 1 }]}
        >
          <Ionicons name="trash-outline" size={18} color={theme.colors.textTertiary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 56 },
  body: { flex: 1, gap: 2 },
  amount: { fontWeight: '600', flexShrink: 1 },
  delete: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
});
