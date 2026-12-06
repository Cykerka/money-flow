import { useRef, type ReactNode } from 'react';
import { Animated, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { useTheme } from '../../theme';
import { MIN_TOUCH_TARGET } from '../../theme/tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { AppText } from './AppText';

interface InputProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string;
  /** Renders a leading adornment (icon, currency code). */
  leading?: ReactNode;
  containerStyle?: ViewStyle;
}

/** Input — labeled text field, ≥48dp, error state, keyboard-friendly (spec 3.1). */
export function Input({ label, hint, error, leading, containerStyle, style, onFocus, onBlur, ...rest }: InputProps) {
  const { theme } = useTheme();
  const reduce = useReducedMotion();
  const focus = useRef(new Animated.Value(0)).current;
  const idleBorder = error ? theme.colors.danger : theme.colors.borderStrong;
  const activeBorder = error ? theme.colors.danger : 'rgba(242,193,78,0.7)';

  const animateFocus = (to: number) => {
    if (reduce) {
      focus.setValue(to);
      return;
    }
    Animated.timing(focus, {
      toValue: to,
      duration: 160,
      useNativeDriver: false,
    }).start();
  };

  const borderColor = focus.interpolate({ inputRange: [0, 1], outputRange: [idleBorder, activeBorder] });

  return (
    <View style={containerStyle}>
      {label ? (
        <AppText variant="label" color="secondary" style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <Animated.View
        style={[
          styles.wrap,
          {
            borderColor,
            backgroundColor: theme.isDark ? 'rgba(0,0,0,0.35)' : theme.colors.cardRaised,
            borderRadius: theme.radii.m,
          },
        ]}
      >
        {leading ? <View style={styles.leading}>{leading}</View> : null}
        <TextInput
          placeholderTextColor={theme.colors.textTertiary}
          style={[styles.input, { color: theme.colors.text, minHeight: MIN_TOUCH_TARGET }, style]}
          onFocus={(event) => {
            animateFocus(1);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            animateFocus(0);
            onBlur?.(event);
          }}
          {...rest}
        />
      </Animated.View>
      {error ? (
        <Text style={[theme.typography.caption, { color: theme.colors.danger, marginTop: 6 }]}>{error}</Text>
      ) : hint ? (
        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 6 }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 6 },
  wrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, paddingHorizontal: 14 },
  leading: { marginRight: 8 },
  input: { flex: 1, fontSize: 16, paddingVertical: 10 },
});
