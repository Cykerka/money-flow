import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useT, useI18nStore } from '../i18n';
import { CURRENCIES, moneyDivisor } from '../i18n/currencies';
import { useDataStore, type LocalGoal } from '../store/data';
import { useSettingsStore } from '../store/settings';
import { useTheme } from '../theme';
import { isValidISODate } from '../utils/dates';
import { parseMoneyInput } from '../utils/finance';
import { formatMoney } from '../utils/format';
import { AppText } from './ui/AppText';
import { BottomSheet } from './ui/BottomSheet';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

interface GoalSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Present = edit an existing goal; absent = create. */
  goal?: LocalGoal | null;
}

export function GoalSheet({ visible, onClose, goal }: GoalSheetProps) {
  const t = useT();
  const { theme } = useTheme();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);
  const addGoal = useDataStore((s) => s.addGoal);
  const updateGoal = useDataStore((s) => s.updateGoal);

  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName(goal?.name ?? '');
    setTarget(
      goal ? String(Number((goal.targetCents / moneyDivisor(currency)).toFixed(2))) : '',
    );
    setDeadline(goal?.deadline ?? '');
    setPriority(goal?.priority ?? 1);
    setError(null);
  }, [visible, goal, currency]);

  const submit = () => {
    if (!name.trim()) {
      setError(t('goalsInvalidName'));
      return;
    }
    const cents = parseMoneyInput(target, currency);
    if (!cents) {
      setError(t('goalsInvalidTarget'));
      return;
    }
    if (goal && cents < goal.savedCents) {
      setError(t('goalsTargetBelowSaved', { v: formatMoney(goal.savedCents, currency, locale) }));
      return;
    }
    if (deadline.trim() && !isValidISODate(deadline.trim())) {
      setError(t('invalidDate'));
      return;
    }
    if (priority < 1 || priority > 5) {
      setError(t('goalsInvalidPriority'));
      return;
    }
    if (goal) {
      updateGoal(goal.id, {
        name: name.trim(),
        targetCents: cents,
        deadline: deadline.trim() || null,
        priority,
      });
    } else {
      addGoal({ name: name.trim(), targetCents: cents, deadline: deadline.trim() || null, priority });
    }
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={goal ? t('goalsEditTitle') : t('goalsNew')}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Input
          label={t('goalsName')}
          value={name}
          onChangeText={(value) => {
            setName(value);
            setError(null);
          }}
          placeholder={t('goalsNamePlaceholder')}
          maxLength={60}
        />
        <Input
          label={t('goalsTarget')}
          value={target}
          onChangeText={(value) => {
            setTarget(value);
            setError(null);
          }}
          keyboardType="decimal-pad"
          placeholder={t('goalsTargetPlaceholder')}
          leading={
            <AppText variant="label" color="primary">
              {CURRENCIES[currency]?.symbol ?? currency}
            </AppText>
          }
        />
        <Input
          label={t('goalsDeadline')}
          value={deadline}
          onChangeText={(value) => {
            setDeadline(value);
            setError(null);
          }}
          placeholder={t('goalsDeadlinePlaceholder')}
          autoCapitalize="none"
        />

        <View>
          <AppText variant="label" color="secondary" style={styles.label}>
            {t('goalsPriorityField')}
          </AppText>
          <View style={styles.priorityRow}>
            {[1, 2, 3, 4, 5].map((value) => {
              const active = value === priority;
              return (
                <Pressable
                  key={value}
                  onPress={() => setPriority(value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.priority,
                    {
                      borderColor: active ? theme.colors.primary : theme.colors.border,
                      backgroundColor: active ? 'rgba(242,193,78,0.12)' : theme.colors.cardRaised,
                    },
                  ]}
                >
                  <AppText variant="body" color={active ? 'primary' : 'secondary'} style={styles.priorityText}>
                    {value}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <AppText variant="caption" color="secondary">
          {t('goalsEditHint')}
        </AppText>

        {error ? (
          <AppText variant="caption" color="danger">
            {error}
          </AppText>
        ) : null}
        <View style={styles.actions}>
          <Button label={t('cancel')} variant="ghost" onPress={onClose} style={styles.action} />
          <Button
            label={goal ? t('goalsSave') : t('goalsCreate')}
            onPress={submit}
            style={styles.actionMain}
          />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

interface GoalContributeSheetProps {
  goal: LocalGoal | null;
  mode: 'add' | 'withdraw';
  onClose: () => void;
}

export function GoalContributeSheet({ goal, mode, onClose }: GoalContributeSheetProps) {
  const t = useT();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);
  const contribute = useDataStore((s) => s.contributeToGoal);
  const withdraw = useDataStore((s) => s.withdrawFromGoal);

  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!goal) return;
    setAmount('');
    setError(null);
  }, [goal, mode]);

  const submit = () => {
    if (!goal) return;
    const cents = parseMoneyInput(amount, currency);
    if (!cents) {
      setError(t('txInvalidAmount'));
      return;
    }
    if (mode === 'withdraw' && cents > goal.savedCents) {
      setError(t('goalsCannotWithdraw', { v: formatMoney(goal.savedCents, currency, locale) }));
      return;
    }
    if (mode === 'add') contribute(goal.id, cents);
    else withdraw(goal.id, cents);
    onClose();
  };

  return (
    <BottomSheet
      visible={goal !== null}
      onClose={onClose}
      title={
        goal
          ? mode === 'add'
            ? t('goalsContributeTitle', { name: goal.name })
            : t('goalsWithdrawTitle', { name: goal.name })
          : ''
      }
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {goal ? (
          <AppText variant="caption" color="secondary">
            {t('goalsSavedOf', {
              saved: formatMoney(goal.savedCents, currency, locale),
              target: formatMoney(goal.targetCents, currency, locale),
            })}
          </AppText>
        ) : null}
        <Input
          label={mode === 'add' ? t('goalsContributeAmount') : t('goalsWithdrawAmount')}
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
        {error ? (
          <AppText variant="caption" color="danger">
            {error}
          </AppText>
        ) : null}
        <View style={styles.actions}>
          <Button label={t('cancel')} variant="ghost" onPress={onClose} style={styles.action} />
          <Button
            label={mode === 'add' ? t('goalsContribute') : t('goalsWithdrawAction')}
            onPress={submit}
            style={styles.actionMain}
          />
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 460 },
  content: { gap: 12, paddingBottom: 8 },
  label: { marginBottom: 6 },
  priorityRow: { flexDirection: 'row', gap: 8 },
  priority: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 10,
  },
  priorityText: { fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  action: { flex: 1 },
  actionMain: { flex: 2 },
});
