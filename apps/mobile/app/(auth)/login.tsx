import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Link, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../../src/components/ui/AppText';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { Segmented } from '../../src/components/ui/Segmented';
import { useTheme } from '../../src/theme';
import { useAuthStore } from '../../src/store/auth';
import { isSupabaseConfigured } from '../../src/services/supabase';
import { useT, useI18nStore } from '../../src/i18n';
import { LOCALE_LABELS, LOCALES } from '../../src/i18n/labels';

export default function LoginScreen() {
  const { theme } = useTheme();
  const t = useT();
  const locale = useI18nStore((s) => s.locale);
  const setLocale = useI18nStore((s) => s.setLocale);
  const { signIn, loading, error } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const emailValid = /.+@.+\..+/.test(email);
  const canSubmit = emailValid && password.length >= 6 && !loading;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 24 : 0}
    >
      <ScrollView
        style={{ backgroundColor: theme.colors.background }}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={[styles.logoWrap, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
            <Ionicons name="stats-chart" size={30} color={theme.colors.primary} />
          </View>
          <AppText variant="display" color="primary">
            MONEY FLOW
          </AppText>
          <AppText variant="caption" color="secondary" center>
            {t('authTagline')}
          </AppText>
          <Segmented
            segments={LOCALES.map((l) => ({ value: l, label: LOCALE_LABELS[l] }))}
            value={locale}
            onChange={setLocale}
            testID="login-language"
          />
        </View>

        <Card style={styles.card}>
          <AppText variant="heading" style={styles.fieldGap}>
            {t('signIn')}
          </AppText>

          {!isSupabaseConfigured ? (
            <View style={[styles.hint, { backgroundColor: theme.colors.skeleton, borderRadius: theme.radii.m }]}>
              <AppText variant="caption" color="secondary">
                {t('backendHint')}
              </AppText>
            </View>
          ) : null}

          <Input
            testID="login-email"
            label={t('email')}
            value={email}
            onChangeText={setEmail}
            placeholder={t('emailPlaceholder')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            inputMode="email"
            containerStyle={styles.field}
          />

          <Input
            testID="login-password"
            label={t('password')}
            value={password}
            onChangeText={setPassword}
            placeholder={t('passwordHint')}
            secureTextEntry
            autoComplete="password"
            containerStyle={styles.field}
          />

          {error ? (
            <AppText variant="caption" color="danger" style={styles.error}>
              {error}
            </AppText>
          ) : null}

          <Button
            testID="login-submit"
            label={t('signIn')}
            onPress={() => void signIn(email.trim(), password)}
            disabled={!canSubmit}
            loading={loading}
            style={styles.submit}
          />

          <View style={styles.footer}>
            <AppText variant="caption" color="secondary">
              {t('noAccount')}
            </AppText>
            <Link href="/register" asChild>
              <AppText variant="caption" color="primary" style={styles.link}>
                {t('createOne')}
              </AppText>
            </Link>
          </View>
        </Card>

        <Stack.Screen options={{ title: t('signIn') }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  header: { alignItems: 'center', gap: 10, marginBottom: 24 },
  logoWrap: { width: 60, height: 60, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderWidth: 1 },
  card: { maxWidth: 480, width: '100%', alignSelf: 'center' },
  hint: { padding: 12, marginBottom: 12 },
  field: { marginTop: 12 },
  error: { marginTop: 12 },
  submit: { marginTop: 20 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 16 },
  link: { fontWeight: '600' },
  fieldGap: { marginBottom: 4 },
});
