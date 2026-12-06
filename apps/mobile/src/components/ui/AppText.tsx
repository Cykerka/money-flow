import { StyleSheet, Text, type TextProps } from 'react-native';
import { useTheme } from '../../theme';

export type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'caption' | 'small' | 'label';
export type TextColor = 'text' | 'secondary' | 'tertiary' | 'primary' | 'accent' | 'danger' | 'success' | 'warning' | 'inverse';

interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: TextColor;
  center?: boolean;
}

/** AppText — typographic scale from the design tokens (Phase 2 gold palette). */
export function AppText({ variant = 'body', color = 'text', center, style, ...rest }: AppTextProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const colorValue =
    color === 'secondary' ? c.textSecondary
    : color === 'tertiary' ? c.textTertiary
    : color === 'primary' ? c.primary
    : color === 'accent' ? c.secondary
    : color === 'danger' ? c.danger
    : color === 'success' ? c.success
    : color === 'warning' ? c.warning
    : color === 'inverse' ? c.primaryText
    : c.text;
  return (
    <Text
      style={[theme.typography[variant], { color: colorValue }, center && styles.center, style]}
      maxFontSizeMultiplier={1.3}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({ center: { textAlign: 'center' } });
