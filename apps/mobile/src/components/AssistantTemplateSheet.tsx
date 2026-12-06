import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { EXPENSE_CATEGORIES } from '../constants/categories';
import { useT, useI18nStore } from '../i18n';
import { CURRENCIES } from '../i18n/currencies';
import { useDataStore } from '../store/data';
import { useSettingsStore } from '../store/settings';
import { useTheme } from '../theme';
import { parseMoneyInput } from '../utils/finance';
import type { AssistantArgs, AssistantIntent } from '../utils/assistant';
import { AppText } from './ui/AppText';
import { BottomSheet } from './ui/BottomSheet';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

export interface TemplateSpec {
  intent: AssistantIntent;
  label: string;
  needsCategory?: boolean;
  needsGoal?: boolean;
  needsAmount?: boolean;
}

interface AssistantTemplateSheetProps {
  template: TemplateSpec | null;
  onClose: () => void;
  onSubmit: (args: AssistantArgs) => void;
}

/** Collects the arguments a template needs before the deterministic answer. */
export function AssistantTemplateSheet({
  template,
  onClose,
  onSubmit,
}: AssistantTemplateSheetProps) {
  const t = useT();
  const { theme } = useTheme();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);
  const goals = useDataStore((s) => s.goals);

  const [categoryId, setCategoryId] = useState(EXPENSE_CATEGORIES[0].id);
  const [goalId, setGoalId] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!template) return;
    setCategoryId(EXPENSE_CATEGORIES[0].id);
    setGoalId(goals[0]?.id ?? '');
    setAmount('');
    setError(null);
  }, [template, goals]);

  const submit = () => {
    if (!template) return;
    let amountCents: number | undefined;
    if (template.needsAmount) {
      const parsed = parseMoneyInput(amount, currency);
      if (!parsed) {
        setError(t('assistantInvalidAmount'));
        return;
      }
      amountCents = parsed;
    }
    if (template.needsGoal && goals.length > 0 && !goalId) {
      setError(t('assistantPick'));
      return;
    }
    onSubmit({
      amountCents,
      categoryId: template.needsCategory ? categoryId : undefined,
      goalId: template.needsGoal && goalId ? goalId : undefined,
    });
  };

  return (
    <BottomSheet visible={template !== null} onClose={onClose} title={template?.label ?? ''}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {template?.needsCategory ? (
          <View>
            <AppText variant="label" color="secondary" style={styles.label}>
              {t('pickCat')}
            </AppText>
            <View style={styles.chips}>
              {EXPENSE_CATEGORIES.map((category) => {
                const active = category.id === categoryId;
                return (
                  <Pressable
                    key={category.id}
                    onPress={() => {
                      setCategoryId(category.id);
                      setError(null);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.chip,
                      {
                        borderColor: active ? theme.colors.primary : theme.colors.border,
                        backgroundColor: active
                          ? 'rgba(242,193,78,0.10)'
                          : theme.colors.cardRaised,
                      },
                    ]}
                  >
                    <Ionicons
                      name={category.icon}
                      size={16}
                      color={active ? theme.colors.primary : theme.colors.textSecondary}
                    />
                    <AppText
                      variant="caption"
                      style={{ color: active ? theme.colors.primary : theme.colors.text }}
                    >
                      {category.name[locale]}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {template?.needsGoal ? (
          <View>
            <AppText variant="label" color="secondary" style={styles.label}>
              {t('pickGoal')}
            </AppText>
            {goals.length === 0 ? (
              <AppText variant="caption" color="secondary">
                {t('assistantNoGoals')}
              </AppText>
            ) : (
              <View style={styles.chips}>
                {goals.map((goal) => {
                  const active = goal.id === goalId;
                  return (
                    <Pressable
                      key={goal.id}
                      onPress={() => {
                        setGoalId(goal.id);
                        setError(null);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.chip,
                        {
                          borderColor: active ? theme.colors.primary : theme.colors.border,
                          backgroundColor: active
                            ? 'rgba(242,193,78,0.10)'
                            : theme.colors.cardRaised,
                        },
                      ]}
                    >
                      <Ionicons
                        name="flag-outline"
                        size={16}
                        color={active ? theme.colors.primary : theme.colors.textSecondary}
                      />
                      <AppText
                        variant="caption"
                        style={{ color: active ? theme.colors.primary : theme.colors.text }}
                        numberOfLines={1}
                      >
                        {goal.name}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        {template?.needsAmount ? (
          <Input
            label={t('pickAmount')}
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
        ) : null}

        {error ? (
          <AppText variant="caption" color="danger">
            {error}
          </AppText>
        ) : null}

        <View style={styles.actions}>
          <Button label={t('cancel')} variant="ghost" onPress={onClose} style={styles.action} />
          <Button label={t('tplApply')} onPress={submit} style={styles.actionMain} />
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
