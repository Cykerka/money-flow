import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Link, Stack } from 'expo-router';

import { AppText } from '../../src/components/ui/AppText';
import { Button } from '../../src/components/ui/Button';
import { Card } from '../../src/components/ui/Card';
import { Input } from '../../src/components/ui/Input';
import { useAuthStore } from '../../src/store/auth';
import { useT } from '../../src/i18n';

export default function RegisterScreen() {
  const { signUp, loading, error } = useAuthStore();
  const t = useT();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const emailValid = /.+@.+\..+/.test(email);
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = displayName.trim().length >= 2 && emailValid && password.length >= 6 && !mismatch && !loading;

  const submit = () => {
    void signUp(email.trim(), password, displayName.trim());
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 24 : 0}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
      >
        <Card style={styles.card}>
          <AppText variant="heading" style={styles.gap}>
            {t('createAccount')}
          </AppText>

          <Input
            testID="register-name"
            label={t('displayName')}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder={t('namePlaceholder')}
            autoCapitalize="words"
            autoComplete="name"
            containerStyle={styles.field}
          />

          <Input
            testID="register-email"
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
            testID="register-password"
            label={t('password')}
            value={password}
            onChangeText={setPassword}
            placeholder={t('passwordHint')}
            secureTextEntry
            autoComplete="new-password"
            containerStyle={styles.field}
          />

          <Input
            testID="register-confirm"
            label={t('confirmPassword')}
            value={confirm}
            onChangeText={setConfirm}
            placeholder={t('confirmPlaceholder')}
            secureTextEntry
            error={mismatch ? t('passwordMismatch') : undefined}
            containerStyle={styles.field}
          />

          {error ? (
            <AppText variant="caption" color="danger" style={styles.error}>
              {error}
            </AppText>
          ) : null}

          <Button testID="register-submit" label={t('createAccount')} onPress={submit} disabled={!canSubmit} loading={loading} style={styles.submit} />

          <View style={styles.footer}>
            <AppText variant="caption" color="secondary">
              {t('haveAccount')}
            </AppText>
            <Link href="/login" asChild>
              <AppText variant="caption" color="primary" style={styles.link}>
                {t('signInLink')}
              </AppText>
            </Link>
          </View>
        </Card>

        <Stack.Screen options={{ title: t('createAccount') }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: { maxWidth: 480, width: '100%', alignSelf: 'center' },
  field: { marginTop: 12 },
  error: { marginTop: 12 },
  submit: { marginTop: 20 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 16 },
  link: { fontWeight: '600' },
  gap: { marginBottom: 4 },
});
