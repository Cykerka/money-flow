import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants/categories';
import { useT, useI18nStore } from '../i18n';
import { CURRENCIES } from '../i18n/currencies';
import { useDataStore } from '../store/data';
import { useSettingsStore } from '../store/settings';
import { useTheme } from '../theme';
import { isValidISODate, todayISO, yesterdayISO } from '../utils/dates';
import { parseMoneyInput } from '../utils/finance';
import { AppText } from './ui/AppText';
import { BottomSheet } from './ui/BottomSheet';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

type TxType = 'income' | 'expense';

interface TransactionSheetProps {
  visible: boolean;
  type: TxType;
  onClose: () => void;
}

/** Add income / expense — writes to the local store, no backend required. */
export function TransactionSheet({ visible, type, onClose }: TransactionSheetProps) {
  const t = useT();
  const { theme } = useTheme();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);
  const addTransaction = useDataStore((s) => s.addTransaction);

  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(EXPENSE_CATEGORIES[0].id);
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setAmount('');
    setNote('');
    setDate(todayISO());
    setError(null);
    setCategoryId(type === 'income' ? INCOME_CATEGORIES[0].id : EXPENSE_CATEGORIES[0].id);
  }, [visible, type]);

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const submit = () => {
    const cents = parseMoneyInput(amount, currency);
    if (!cents) {
      setError(t('txInvalidAmount'));
      return;
    }
    if (!isValidISODate(date)) {
      setError(t('invalidDate'));
      return;
    }
    addTransaction({ type, amountCents: cents, categoryId, note, occurredAt: date });
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={type === 'income' ? t('txAddIncomeTitle') : t('txAddExpenseTitle')}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Input
          label={t('txAmount')}
          value={amount}
          onChangeText={(value) => {
            setAmount(value);
            setError(null);
          }}
          keyboardType="decimal-pad"
          placeholder="0"
          leading={
            <AppText variant="label" color="primary">
              {CURRENCIES[currency]?.symbol ?? currency}
            </AppText>
          }
        />

        <View>
          <AppText variant="label" color="secondary" style={styles.label}>
            {t('txCategory')}
          </AppText>
          <View style={styles.chips}>
            {categories.map((category) => {
              const active = category.id === categoryId;
              return (
                <Pressable
                  key={category.id}
                  onPress={() => setCategoryId(category.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.chip,
                    {
                      borderColor: active ? theme.colors.primary : theme.colors.border,
                      backgroundColor: active ? 'rgba(242,193,78,0.10)' : theme.colors.cardRaised,
                    },
                  ]}
                >
                  <Ionicons
                    name={category.icon}
                    size={16}
                    color={active ? theme.colors.primary : theme.colors.textSecondary}
                  />
                  <AppText variant="caption" style={{ color: active ? theme.colors.primary : theme.colors.text }}>
                    {category.name[locale]}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Input
          label={t('txNote')}
          value={note}
          onChangeText={setNote}
          placeholder={t('txNotePlaceholder')}
          maxLength={120}
        />

        <Input
          label={t('txDate')}
          value={date}
          onChangeText={(value) => {
            setDate(value);
            setError(null);
          }}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
        />
        <View style={styles.dateChips}>
          <Pressable
            onPress={() => setDate(todayISO())}
            style={[styles.dateChip, { borderColor: date === todayISO() ? theme.colors.primary : theme.colors.border }]}
          >
            <AppText variant="caption" color={date === todayISO() ? 'primary' : 'secondary'}>
              {t('txToday')}
            </AppText>
          </Pressable>
          <Pressable
            onPress={() => setDate(yesterdayISO())}
            style={[
              styles.dateChip,
              { borderColor: date === yesterdayISO() ? theme.colors.primary : theme.colors.border },
            ]}
          >
            <AppText variant="caption" color={date === yesterdayISO() ? 'primary' : 'secondary'}>
              {t('txYesterday')}
            </AppText>
          </Pressable>
        </View>

        {error ? (
          <AppText variant="caption" color="danger">
            {error}
          </AppText>
        ) : null}

        <View style={styles.actions}>
          <Button label={t('cancel')} variant="ghost" onPress={onClose} style={styles.action} />
          <Button label={t('txSave')} onPress={submit} style={styles.actionMain} />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 460 },
  content: { gap: 12, paddingBottom: 8 },
  label: { marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dateChips: { flexDirection: 'row', gap: 8, marginTop: -4 },
  dateChip: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, minHeight: 36, justifyContent: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    minHeight: 40,
  },
  actions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  action: { flex: 1 },
  actionMain: { flex: 2 },
});
