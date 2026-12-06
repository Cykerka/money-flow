import 'react-native-gesture-handler';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { OpeningSplash } from '../src/components/OpeningSplash';
import { ThemeProvider, useTheme } from '../src/theme';
import { useAuthStore } from '../src/store/auth';
import { useDataStore } from '../src/store/data';
import { useSettingsStore } from '../src/store/settings';
import { useI18nStore, LOCALES, type Locale } from '../src/i18n';
import { CURRENCIES, type CurrencyCode } from '../src/i18n/currencies';
import { loadPref } from '../src/utils/prefs';
import { isSupabaseConfigured } from '../src/services/supabase';

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 2 } },
});

// Open on the tabs when the app is used fully offline (no Supabase backend).
export const unstable_settings = { initialRouteName: '(tabs)' };

export default function RootLayout() {
  const hydrate = useDataStore((s) => s.hydrate);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Restore the chosen interface language and currency (stored on the device).
  useEffect(() => {
    void (async () => {
      const savedLocale = await loadPref('locale');
      if (savedLocale && (LOCALES as string[]).includes(savedLocale)) {
        useI18nStore.setState({ locale: savedLocale as Locale });
      }
      const savedCurrency = await loadPref('currency');
      if (savedCurrency && CURRENCIES[savedCurrency]) {
        useSettingsStore.setState({ currency: savedCurrency as CurrencyCode });
      }
    })();
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <RootNavigator />
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { theme } = useTheme();
  const { session, ready, init } = useAuthStore();
  const hydrated = useDataStore((s) => s.hydrated);
  const onboardingComplete = useDataStore((s) => s.profile.onboardingComplete);
  const segments = useSegments();
  const router = useRouter();
  const [introVisible, setIntroVisible] = useState(true);
  const finishIntro = useCallback(() => setIntroVisible(false), []);
  const bootReady = ready && hydrated;

  useEffect(() => {
    init();
  }, [init]);

  // Auth gate: unauthenticated users only see (auth), signed-in users never do.
  // Offline build (no Supabase credentials): skip the gate entirely so the app
  // opens straight into the local UI without requiring an account.
  useEffect(() => {
    if (!ready) return;
    if (!isSupabaseConfigured) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!session && !inAuthGroup) {
      router.replace('/login');
    } else if (session && inAuthGroup) {
      router.replace('/');
    }
  }, [session, ready, segments, router]);

  // Onboarding gate: the local profile drives every calculation, so the tabs
  // stay locked until the user has entered income, balance and salary date.
  useEffect(() => {
    if (!hydrated) return;
    const inOnboarding = segments[0] === 'onboarding';
    if (!onboardingComplete && !inOnboarding) {
      router.replace('/onboarding');
    } else if (onboardingComplete && inOnboarding) {
      router.replace('/');
    }
  }, [hydrated, onboardingComplete, segments, router]);

  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      {bootReady ? (
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.colors.background },
          }}
        >
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
        </Stack>
      ) : (
        <View style={[styles.root, { backgroundColor: theme.colors.background }]} />
      )}
      {introVisible ? <OpeningSplash ready={bootReady} onDone={finishIntro} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
