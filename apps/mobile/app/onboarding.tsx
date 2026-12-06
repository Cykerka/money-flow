import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { AppText } from '../src/components/ui/AppText';
import { Button } from '../src/components/ui/Button';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Screen } from '../src/components/ui/Screen';
import { Segmented } from '../src/components/ui/Segmented';
import { CurrencySheet } from '../src/components/CurrencySheet';
import { CURRENCIES } from '../src/i18n/currencies';
import { LOCALE_LABELS, LOCALES } from '../src/i18n/labels';
import { useI18nStore, useT } from '../src/i18n';
import { useDataStore } from '../src/store/data';
import { useSettingsStore } from '../src/store/settings';
import { useTheme } from '../src/theme';
import { addDaysISO, todayISO } from '../src/utils/dates';
import { parseMoneyInput, parseMoneyInputAllowZero } from '../src/utils/finance';
import { moneyDivisor } from '../src/i18n/currencies';

/**
 * First-run onboarding: the profile facts that power every calculation.
 * Shown only when profile.onboardingComplete is false (fresh install / reset).
 */
export default function OnboardingScreen() {
  const { theme } = useTheme();
  const t = useT();
  const router = useRouter();
  const locale = useI18nStore((s) => s.locale);
  const setLocale = useI18nStore((s) => s.setLocale);
  const currency = useSettingsStore((s) => s.currency);
  const transactions = useDataStore((s) => s.transactions);
  const goals = useDataStore((s) => s.goals);
  const setProfile = useDataStore((s) => s.setProfile);
  const loadDemo = useDataStore((s) => s.loadDemo);

  const [income, setIncome] = useState('2000');
  const [balance, setBalance] = useState('0');
  const [days, setDays] = useState('30');
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasExistingData = transactions.length > 0 || goals.length > 0;

  const start = () => {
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
    const dayCount = Number(days.trim());
    if (!Number.isInteger(dayCount) || dayCount < 1 || dayCount > 90) {
      setError(t('obInvalidDays'));
      return;
    }
    setProfile({
      monthlyIncomeCents: incomeCents,
      openingBalanceCents: balanceCents,
      nextSalaryDate: addDaysISO(todayISO(), dayCount),
      onboardingComplete: true,
    });
    router.replace('/');
  };

  const demo = () => {
    loadDemo({ divisor: moneyDivisor(currency) });
    router.replace('/');
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.hero}>
        <View style={[styles.logo, { borderColor: 'rgba(242,193,78,0.35)' }]}>
          <Ionicons name="wallet-outline" size={34} color={theme.colors.primary} />
        </View>
        <AppText variant="display" color="primary" center>
          MONEY FLOW
        </AppText>
        <AppText variant="body" color="secondary" center>
          {t('obSubtitle')}
        </AppText>
      </View>

      <Card style={styles.card}>
        <AppText variant="heading" style={styles.cardTitle}>
          {t('obSetup')}
        </AppText>

        <Input
          label={t('obIncome')}
          value={income}
          onChangeText={(value) => {
            setIncome(value);
            setError(null);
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
          label={t('obBalance')}
          value={balance}
          onChangeText={(value) => {
            setBalance(value);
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
          label={t('obSalaryDays')}
          value={days}
          onChangeText={(value) => {
            setDays(value);
            setError(null);
          }}
          keyboardType="number-pad"
          placeholder="30"
        />

        <Pressable
          onPress={() => setCurrencyOpen(true)}
          style={[styles.row, { borderColor: theme.colors.borderStrong, backgroundColor: theme.colors.cardRaised }]}
          accessibilityRole="button"
        >
          <View style={styles.rowLeft}>
            <AppText variant="label" color="secondary">
              {t('obCurrency')}
            </AppText>
            <AppText variant="body">
              {CURRENCIES[currency]?.symbol} · {currency} — {CURRENCIES[currency]?.name[locale]}
            </AppText>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
        </Pressable>

        <View style={styles.langRow}>
          <AppText variant="label" color="secondary">
            {t('obLanguage')}
          </AppText>
          <Segmented
            segments={LOCALES.map((l) => ({ value: l, label: LOCALE_LABELS[l] }))}
            value={locale}
            onChange={setLocale}
            testID="onboarding-language"
          />
        </View>

        {hasExistingData ? (
          <AppText variant="caption" color="secondary">
            {t('obExistingData')}
          </AppText>
        ) : null}

        {error ? (
          <AppText variant="caption" color="danger">
            {error}
          </AppText>
        ) : null}

        <Button label={t('obStart')} onPress={start} style={styles.start} />
        <AppText variant="caption" color="secondary" center>
          {t('obStartHint')}
        </AppText>
      </Card>

      <Card style={styles.demoCard}>
        <Button label={t('obDemo')} variant="ghost" onPress={demo} />
        <AppText variant="caption" color="secondary" center style={styles.demoHint}>
          {t('obDemoHint')}
        </AppText>
      </Card>

      <CurrencySheet visible={currencyOpen} onClose={() => setCurrencyOpen(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 32 },
  hero: { alignItems: 'center', gap: 8, paddingTop: 24 },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  card: { gap: 14 },
  cardTitle: { marginBottom: 2 },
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
  rowLeft: { flex: 1, gap: 4 },
  langRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  start: { marginTop: 4 },
  demoCard: { gap: 8 },
  demoHint: { marginTop: 2 },
});
