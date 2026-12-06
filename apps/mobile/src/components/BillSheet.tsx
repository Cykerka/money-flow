import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useT } from '../i18n';
import { CURRENCIES } from '../i18n/currencies';
import { useDataStore } from '../store/data';
import { useSettingsStore } from '../store/settings';
import { addDaysISO, isValidISODate, todayISO } from '../utils/dates';
import { parseMoneyInput } from '../utils/finance';
import { AppText } from './ui/AppText';
import { BottomSheet } from './ui/BottomSheet';
import { Button } from './ui/Button';
import { Input } from './ui/Input';

interface BillSheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Planned, unpaid obligation — counted in Safe to Spend until it is paid. */
export function BillSheet({ visible, onClose }: BillSheetProps) {
  const t = useT();
  const currency = useSettingsStore((s) => s.currency);
  const addBill = useDataStore((s) => s.addBill);

  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(addDaysISO(todayISO(), 7));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setName('');
    setAmount('');
    setDueDate(addDaysISO(todayISO(), 7));
    setError(null);
  }, [visible]);

  const submit = () => {
    const cents = parseMoneyInput(amount, currency);
    if (!name.trim() || !cents || !isValidISODate(dueDate)) {
      setError(t('stsInvalidBill'));
      return;
    }
    addBill({ name: name.trim(), amountCents: cents, dueDate });
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('stsAddBill')}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Input
          label={t('stsBillName')}
          value={name}
          onChangeText={(value) => {
            setName(value);
            setError(null);
          }}
          placeholder="Rent"
          maxLength={60}
        />
        <Input
          label={t('stsBillAmount')}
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
        <Input
          label={t('stsBillDue')}
          value={dueDate}
          onChangeText={(value) => {
            setDueDate(value);
            setError(null);
          }}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
        />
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
  actions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  action: { flex: 1 },
  actionMain: { flex: 2 },
});
