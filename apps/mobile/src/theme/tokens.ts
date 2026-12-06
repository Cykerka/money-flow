/**
 * Design tokens — spec section 3 (premium fintech, dark-first).
 * Phase 2: gold-on-black palette (calm premium, no glows), matching the approved preview.
 * Spacing follows the 4/8pt grid; touch targets are at least 48dp (spec 3.1).
 */

export interface ThemeColors {
  background: string;
  card: string;
  cardRaised: string;
  primary: string;
  primaryText: string;
  secondary: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  danger: string;
  success: string;
  warning: string;
  border: string;
  borderStrong: string;
  skeleton: string;
}

export const darkColors: ThemeColors = {
  background: '#070605',
  card: '#141210',
  cardRaised: '#1B1815',
  primary: '#F2C14E',
  primaryText: '#1A1407',
  secondary: '#D9A441',
  text: '#F4EFE6',
  textSecondary: '#9C9486',
  textTertiary: '#5E584F',
  danger: '#F0616D',
  success: '#62D99A',
  warning: '#FF9F43',
  border: 'rgba(255,255,255,0.06)',
  borderStrong: 'rgba(255,255,255,0.11)',
  skeleton: '#221E1A',
};

export const lightColors: ThemeColors = {
  background: '#FAF7F1',
  card: '#FFFFFF',
  cardRaised: '#F3EEE4',
  primary: '#C9961F',
  primaryText: '#FFFFFF',
  secondary: '#A8792A',
  text: '#1A1407',
  textSecondary: '#6B6357',
  textTertiary: '#9C9486',
  danger: '#D6455A',
  success: '#1F9D63',
  warning: '#D97B1A',
  border: '#E8E1D4',
  borderStrong: '#D5CCBB',
  skeleton: '#EFE9DD',
};

/** 4/8pt spacing grid. */
export const spacing = {
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radii = {
  s: 8,
  m: 12,
  l: 16,
  xl: 20,
  round: 999,
} as const;

export const typography = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '700' as const },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700' as const },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '600' as const },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  small: { fontSize: 11, lineHeight: 14, fontWeight: '500' as const },
  label: { fontSize: 10, lineHeight: 13, fontWeight: '600' as const, letterSpacing: 0.8, textTransform: 'uppercase' as const },
} as const;

/** Minimum touch target (spec 3.1: interactive elements ≥ 48dp). */
export const MIN_TOUCH_TARGET = 48;

export interface Theme {
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  isDark: boolean;
}

export function buildTheme(isDark: boolean): Theme {
  return {
    colors: isDark ? darkColors : lightColors,
    spacing,
    radii,
    typography,
    isDark,
  };
}
