import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { EXPENSE_CATEGORIES } from '../constants/categories';
import { useT, useI18nStore } from '../i18n';
import { CURRENCIES, moneyDivisor } from '../i18n/currencies';
import { useDataStore } from '../store/data';
import { useSettingsStore } from '../store/settings';
import { useTheme } from '../theme';
import { parseMoneyInput } from '../utils/finance';
import { AppText } from './ui/AppText';
import { BottomSheet } from './ui/BottomSheet';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

interface BudgetLimitSheetProps {
  visible: boolean;
  onClose: () => void;
  /** null = add a new limit, otherwise the category being edited. */
  editCategoryId: string | null;
}

export function BudgetLimitSheet({ visible, onClose, editCategoryId }: BudgetLimitSheetProps) {
  const t = useT();
  const { theme } = useTheme();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);
  const budgets = useDataStore((s) => s.budgets);
  const setBudget = useDataStore((s) => s.setBudget);

  const [categoryId, setCategoryId] = useState(EXPENSE_CATEGORIES[0].id);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  const amountFor = (id: string, source: Record<string, number>): string => {
    const existing = source[id];
    return existing ? String(Number((existing / moneyDivisor(currency)).toFixed(2))) : '';
  };

  const selectCategory = (id: string) => {
    setCategoryId(id);
    setAmount(amountFor(id, budgets));
    setError(null);
  };

  useEffect(() => {
    if (!visible) return;
    const nextCategory = editCategoryId ?? EXPENSE_CATEGORIES[0].id;
    setCategoryId(nextCategory);
    setAmount(amountFor(nextCategory, budgets));
    setError(null);
  }, [visible, editCategoryId, budgets, currency]);

  const categories = editCategoryId
    ? EXPENSE_CATEGORIES.filter((category) => category.id === editCategoryId)
    : EXPENSE_CATEGORIES;

  const submit = () => {
    const cents = parseMoneyInput(amount, currency);
    if (!cents) {
      setError(t('budgetInvalidLimit'));
      return;
    }
    setBudget(categoryId, cents);
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={editCategoryId ? t('budgetEditLimit') : t('budgetAddLimit')}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Input
          label={t('budgetLimitAmount')}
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
                  onPress={() => selectCategory(category.id)}
                  disabled={editCategoryId !== null}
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

        {error ? (
          <AppText variant="caption" color="danger">
            {error}
          </AppText>
        ) : null}

        <View style={styles.actions}>
          <Button label={t('cancel')} variant="ghost" onPress={onClose} style={styles.action} />
          <Button label={t('save')} onPress={submit} style={styles.actionMain} />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 420 },
  content: { gap: 12, paddingBottom: 8 },
  label: { marginBottom: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
