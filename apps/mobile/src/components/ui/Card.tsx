import { type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../../theme';

interface CardProps {
  children: ReactNode;
  /** Highlighted surface (primary metric) — subtle gold tint, hairline border. */
  accent?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Card — calm surface: hairline border, no shadow (Phase 2 minimal look). */
export function Card({ children, accent, style, testID }: CardProps) {
  const { theme } = useTheme();
  return (
    <View
      testID={testID}
      style={[
        {
          backgroundColor: theme.colors.card,
          borderRadius: theme.radii.l,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: accent ? 'rgba(242,193,78,0.22)' : theme.colors.border,
          padding: theme.spacing.l,
        },
        accent && { backgroundColor: 'rgba(242,193,78,0.04)' },
        style,
      ]}
    >
      {children}
    </View>
  );
}
