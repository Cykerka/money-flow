import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'MONEY FLOW',
  slug: 'money-flow',
  version: '0.1.5',
  orientation: 'default', // portrait + landscape, per spec 3.1
  scheme: 'moneyflow',
  userInterfaceStyle: 'automatic', // dark is the default theme in-app
  newArchEnabled: true,
  platforms: ['android', 'ios'],
  icon: './assets/icon.png',
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#070605',
  },
  plugins: ['expo-router', 'expo-secure-store', 'expo-font'],
  extra: {
    eas: { projectId: '3d578ff8-946c-4b19-8c1e-e0903d8360d5' },
  },
  android: {
    package: 'com.moneyflow.app',
    // Layouts respect system bars via react-native-safe-area-context. Edge-to-edge
    // is managed by the Android version for this Expo SDK.
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#050505',
    },
  },
  ios: {
    bundleIdentifier: 'com.moneyflow.app',
    supportsTablet: true,
  },
};

export default config;
