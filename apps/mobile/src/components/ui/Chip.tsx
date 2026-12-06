import { StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme';
import { AppText } from './AppText';

export type ChipTone = 'neutral' | 'primary' | 'success' | 'danger' | 'warning';

interface ChipProps {
  label: string;
  tone?: ChipTone;
}

/** Small status pill — budget status, goal health, priority and deadlines. */
export function Chip({ label, tone = 'neutral' }: ChipProps) {
  const { theme } = useTheme();
  const palette = theme.colors;

  const color =
    tone === 'primary'
      ? palette.primary
      : tone === 'success'
        ? palette.success
        : tone === 'danger'
          ? palette.danger
          : tone === 'warning'
            ? palette.warning
            : palette.textSecondary;

  const background =
    tone === 'primary'
      ? 'rgba(242,193,78,0.10)'
      : tone === 'success'
        ? 'rgba(98,217,154,0.10)'
        : tone === 'danger'
          ? 'rgba(240,97,109,0.10)'
          : tone === 'warning'
            ? 'rgba(255,159,67,0.10)'
            : 'transparent';

  return (
    <View style={[styles.chip, { borderColor: color, backgroundColor: background }]}>
      <AppText variant="small" style={[styles.label, { color }]} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  label: { fontWeight: '700', letterSpacing: 0.3, flexShrink: 1 },
});
