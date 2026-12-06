import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../../theme';
import { AppText } from './AppText';

interface StatProps {
  label: string;
  value: string;
  tone?: 'text' | 'primary' | 'success' | 'danger' | 'warning' | 'secondary';
  style?: StyleProp<ViewStyle>;
}

/** Compact metric tile used in 2×2 grids on Home, Safe to Spend, Goals and Budget. */
export function Stat({ label, value, tone = 'text', style }: StatProps) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.tile,
        { backgroundColor: theme.colors.cardRaised, borderColor: theme.colors.border },
        style,
      ]}
    >
      <AppText
        variant="body"
        color={tone}
        style={styles.value}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.72}
      >
        {value}
      </AppText>
      <AppText variant="small" color="secondary" style={styles.label} numberOfLines={2}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: '46%',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 10,
    minHeight: 62,
    justifyContent: 'center',
  },
  value: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  label: { marginTop: 3, letterSpacing: 0.5, textTransform: 'uppercase' },
});
