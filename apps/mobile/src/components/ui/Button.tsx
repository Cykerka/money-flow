import { useRef, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, type ViewStyle } from 'react-native';

import { useTheme } from '../../theme';
import { MIN_TOUCH_TARGET } from '../../theme/tokens';
import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  style?: ViewStyle;
  testID?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Button — ≥48dp touch target (spec 3.1), loading and disabled states, and a
 * soft spring press feedback. Labels may wrap to two lines on narrow screens.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  icon,
  style,
  testID,
}: ButtonProps) {
  const { theme } = useTheme();
  const isDisabled = disabled || loading;
  const scale = useRef(new Animated.Value(1)).current;

  const palette = theme.colors;
  const background =
    variant === 'primary' ? palette.primary
    : variant === 'danger' ? 'rgba(240,97,109,0.12)'
    : 'transparent';
  const border =
    variant === 'primary' ? undefined
    : variant === 'secondary'
      ? { borderWidth: 1, borderColor: 'rgba(242,193,78,0.45)' }
      : variant === 'danger'
        ? { borderWidth: 1, borderColor: 'rgba(240,97,109,0.35)' }
        : { borderWidth: 1, borderColor: palette.borderStrong };
  const foreground =
    variant === 'primary' ? palette.primaryText
    : variant === 'secondary' ? palette.primary
    : variant === 'danger' ? '#FF8A93'
    : palette.text;

  const springTo = (value: number) =>
    Animated.spring(scale, {
      toValue: value,
      useNativeDriver: true,
      speed: value === 1 ? 28 : 42,
      bounciness: value === 1 ? 7 : 0,
    }).start();

  return (
    <AnimatedPressable
      testID={testID}
      onPress={onPress}
      onPressIn={() => springTo(0.96)}
      onPressOut={() => springTo(1)}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      style={[
        styles.base,
        {
          backgroundColor: background,
          minHeight: MIN_TOUCH_TARGET,
          borderRadius: theme.radii.m,
          opacity: isDisabled ? 0.45 : 1,
        },
        border,
        style,
        { transform: [{ scale }] },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          {icon}
          <AppText
            variant="body"
            style={{ color: foreground, fontWeight: '600', textAlign: 'center', flexShrink: 1 }}
            numberOfLines={2}
          >
            {label}
          </AppText>
        </>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
});
