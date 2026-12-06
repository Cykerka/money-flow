import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { AppText } from '../src/components/ui/AppText';
import { Button } from '../src/components/ui/Button';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Screen } from '../src/components/ui/Screen';
import { Segmented } from '../src/components/ui/Segmented';
import { CurrencySheet } from '../src/components/CurrencySheet';
import { CURRENCIES, moneyDivisor } from '../src/i18n/currencies';
import { LOCALE_LABELS, LOCALES } from '../src/i18n/labels';
import { useI18nStore, useT } from '../src/i18n';
import { useDataStore } from '../src/store/data';
import { useSettingsStore } from '../src/store/settings';
import { useTheme } from '../src/theme';
import { addDaysISO, isValidISODate, todayISO } from '../src/utils/dates';
import { parseMoneyInput, parseMoneyInputAllowZero } from '../src/utils/finance';

/** Profile + interface settings. Everything is stored on the device. */
export default function SettingsScreen() {
  const { theme } = useTheme();
  const t = useT();
  const router = useRouter();
  const locale = useI18nStore((s) => s.locale);
  const setLocale = useI18nStore((s) => s.setLocale);
  const currency = useSettingsStore((s) => s.currency);
  const profile = useDataStore((s) => s.profile);
  const setProfile = useDataStore((s) => s.setProfile);
  const resetAll = useDataStore((s) => s.resetAll);

  const [income, setIncome] = useState(
    profile.monthlyIncomeCents > 0
      ? String(Number((profile.monthlyIncomeCents / moneyDivisor(currency)).toFixed(2)))
      : '',
  );
  const [balance, setBalance] = useState(
    String(Number((profile.openingBalanceCents / moneyDivisor(currency)).toFixed(2))),
  );
  const [nextSalary, setNextSalary] = useState(
    profile.nextSalaryDate ?? addDaysISO(todayISO(), 30),
  );
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Re-denominate the inputs when the currency changes (no conversion).
  useEffect(() => {
    setIncome(
      profile.monthlyIncomeCents > 0
        ? String(Number((profile.monthlyIncomeCents / moneyDivisor(currency)).toFixed(2)))
        : '',
    );
    setBalance(String(Number((profile.openingBalanceCents / moneyDivisor(currency)).toFixed(2))));
    setSaved(false);
  }, [currency, profile.monthlyIncomeCents, profile.openingBalanceCents]);

  const save = () => {
    const incomeCents = parseMoneyInput(income, currency);
    if (!incomeCents) {
      setError(t('obInvalidIncome'));
      return;
    }
    const balanceCents = parseMoneyInputAllowZero(balance, currency);
    if (balanceCents === null) {
      setError(t('obInvalidBalance'));
      return;
    }
    if (!isValidISODate(nextSalary)) {
      setError(t('settingsInvalidDate'));
      return;
    }
    setProfile({
      monthlyIncomeCents: incomeCents,
      openingBalanceCents: balanceCents,
      nextSalaryDate: nextSalary,
    });
    setError(null);
    setSaved(true);
  };

  const reonboard = () => {
    setProfile({ onboardingComplete: false });
    router.replace('/onboarding');
  };

  const clearAll = () => {
    Alert.alert(t('settingsResetTitle'), t('settingsResetBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: () => {
          resetAll();
          router.replace('/onboarding');
        },
      },
    ]);
  };

  return (
    <Screen>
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
        <AppText variant="title">{t('settings')}</AppText>
        <View style={styles.back} />
      </View>

      <Card style={styles.card}>
        <AppText variant="heading">{t('language')}</AppText>
        <AppText variant="caption" color="secondary">
          {t('languageNote')}
        </AppText>
        <Segmented
          segments={LOCALES.map((l) => ({ value: l, label: LOCALE_LABELS[l] }))}
          value={locale}
          onChange={setLocale}
          testID="settings-language"
        />
      </Card>

      <Card style={styles.card}>
        <AppText variant="heading">{t('currencyLbl')}</AppText>
        <Pressable
          onPress={() => setCurrencyOpen(true)}
          style={[styles.row, { borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.cardRaised }]}
          accessibilityRole="button"
        >
          <View style={styles.rowLeft}>
            <AppText variant="body">
              {CURRENCIES[currency]?.symbol} · {currency}
            </AppText>
            <AppText variant="caption" color="secondary">
              {CURRENCIES[currency]?.name[locale]}
            </AppText>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
        </Pressable>
        <AppText variant="caption" color="secondary">
          {t('settingsHint')}
        </AppText>
      </Card>

      <Card style={styles.card}>
        <AppText variant="heading">{t('settingsProfile')}</AppText>
        <AppText variant="caption" color="secondary">
          {t('settingsProfileHint')}
        </AppText>
        <Input
          label={t('settingsIncome')}
          value={income}
          onChangeText={(value) => {
            setIncome(value);
            setError(null);
            setSaved(false);
          }}
          keyboardType="decimal-pad"
          placeholder="2000"
          leading={
            <AppText variant="label" color="primary">
              {CURRENCIES[currency]?.symbol ?? currency}
            </AppText>
          }
        />
        <Input
          label={t('settingsBalance')}
          value={balance}
          onChangeText={(value) => {
            setBalance(value);
            setError(null);
            setSaved(false);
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
          label={t('settingsNextSalary')}
          value={nextSalary}
          onChangeText={(value) => {
            setNextSalary(value);
            setError(null);
            setSaved(false);
          }}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
        />
        {error ? (
          <AppText variant="caption" color="danger">
            {error}
          </AppText>
        ) : null}
        {saved ? (
          <AppText variant="caption" color="success">
            {t('settingsSaved')}
          </AppText>
        ) : null}
        <Button label={t('settingsSave')} onPress={save} />
      </Card>

      <Card style={styles.card}>
        <Button label={t('settingsReonboard')} variant="ghost" onPress={reonboard} />
        <Button label={t('settingsReset')} variant="danger" onPress={clearAll} />
      </Card>

      <CurrencySheet visible={currencyOpen} onClose={() => setCurrencyOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 12 },
  card: { gap: 12, marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 56,
    gap: 12,
  },
  rowLeft: { flex: 1, gap: 2 },
});
