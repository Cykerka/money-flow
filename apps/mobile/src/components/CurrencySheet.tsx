import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { CURRENCIES, CURRENCY_ORDER, type CurrencyCode } from '../i18n/currencies';
import { useI18nStore, useT } from '../i18n';
import { useSettingsStore } from '../store/settings';
import { useTheme } from '../theme';
import { AppText } from './ui/AppText';
import { BottomSheet } from './ui/BottomSheet';

interface CurrencySheetProps {
  visible: boolean;
  onClose: () => void;
}

/** Currency list shared by onboarding, Home and Settings. Re-denominates, never converts. */
export function CurrencySheet({ visible, onClose }: CurrencySheetProps) {
  const { theme } = useTheme();
  const t = useT();
  const locale = useI18nStore((s) => s.locale);
  const currency = useSettingsStore((s) => s.currency);
  const setCurrency = useSettingsStore((s) => s.setCurrency);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('currencyLbl')} testID="currency-sheet">
      <AppText variant="caption" color="secondary" style={styles.hint}>
        {t('currencyHint')}
      </AppText>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.list}>
          {CURRENCY_ORDER.map((code: CurrencyCode) => {
            const info = CURRENCIES[code];
            const active = code === currency;
            return (
              <Pressable
                key={code}
                onPress={() => {
                  setCurrency(code);
                  onClose();
                }}
                style={[
                  styles.row,
                  {
                    borderColor: active ? 'rgba(242,193,78,0.45)' : theme.colors.border,
                    backgroundColor: active ? 'rgba(242,193,78,0.08)' : 'transparent',
                  },
                ]}
                testID={`currency-${code}`}
              >
                <View style={[styles.symbol, { backgroundColor: theme.colors.cardRaised }]}>
                  <AppText variant="label" color="primary">
                    {info.symbol}
                  </AppText>
                </View>
                <View style={styles.name}>
                  <AppText variant="body">{info.name[locale]}</AppText>
                  <AppText variant="caption" color="secondary">
                    {code}
                  </AppText>
                </View>
                {active ? <Ionicons name="checkmark" size={20} color={theme.colors.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  hint: { marginBottom: 12 },
  scroll: { maxHeight: 440 },
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 56,
  },
  symbol: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1 },
});
