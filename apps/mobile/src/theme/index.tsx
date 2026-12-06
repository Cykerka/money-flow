import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { buildTheme, type Theme } from './tokens';
import { useScreen, type ScreenInfo } from './breakpoints';

interface ThemeContextValue {
  theme: Theme;
  screen: ScreenInfo;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const colorScheme = useColorScheme();
  const screen = useScreen();
  const value = useMemo<ThemeContextValue>(
    () => ({ theme: buildTheme(colorScheme !== 'light'), screen }),
    [colorScheme, screen],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

export { buildTheme } from './tokens';
export { useScreen, useColumns, resolveBreakpoint } from './breakpoints';
export type { Breakpoint, ScreenInfo } from './breakpoints';
export type { Theme, ThemeColors } from './tokens';
