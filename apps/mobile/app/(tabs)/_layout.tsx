import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { useTheme } from '../../src/theme';
import { useT } from '../../src/i18n';
import type { TranslationKey } from '../../src/i18n/locales/en';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const TABS: Array<{
  name: string;
  titleKey: TranslationKey;
  icon: IoniconName;
  iconOutline: IoniconName;
}> = [
  { name: 'index', titleKey: 'tabHome', icon: 'home', iconOutline: 'home-outline' },
  { name: 'goals', titleKey: 'tabGoals', icon: 'flag', iconOutline: 'flag-outline' },
  { name: 'budget', titleKey: 'tabBudget', icon: 'pie-chart', iconOutline: 'pie-chart-outline' },
  { name: 'activity', titleKey: 'tabActivity', icon: 'list', iconOutline: 'list-outline' },
  { name: 'assistant', titleKey: 'tabAssistant', icon: 'chatbubbles', iconOutline: 'chatbubbles-outline' },
];

export default function TabsLayout() {
  const { theme } = useTheme();
  const t = useT();
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        // Crossfade between tabs instead of a hard cut.
        animation: 'fade',
        // Keep the scene background dark during transitions (no white flashes).
        sceneStyle: { backgroundColor: theme.colors.background },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textTertiary,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: theme.colors.card,
          // No top divider / elevation: the surface change alone separates the bar.
          borderTopWidth: 0,
          elevation: 0,
          shadowOpacity: 0,
          shadowOffset: { width: 0, height: 0 },
          shadowColor: 'transparent',
        },
        tabBarIcon: ({ color, size, focused }) => {
          const tab = TABS.find((x) => x.name === route.name);
          return (
            <Ionicons
              name={(focused ? tab?.icon : tab?.iconOutline) ?? 'ellipse'}
              size={focused ? size + 1 : size}
              color={color}
            />
          );
        },
        // Respect the system font scale without breaking the bar (spec 3.1).
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600', letterSpacing: 0.2 },
        tabBarItemStyle: { paddingTop: 4 },
        lazy: true,
      })}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: t(tab.titleKey) }} />
      ))}
    </Tabs>
  );
}
