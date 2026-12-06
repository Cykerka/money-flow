import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface ProgressBarProps {
  /** 0..1 */
  value: number;
  tone?: 'primary' | 'warning' | 'danger';
  height?: number;
  testID?: string;
}

/**
 * ProgressBar — goal and budget progress. The fill grows into place with a
 * short ease-out, and switches to warning/danger tones for over-limit states.
 */
export function ProgressBar({ value, tone = 'primary', height = 8, testID }: ProgressBarProps) {
  const { theme } = useTheme();
  const reduce = useReducedMotion();
  const clamped = Math.min(Math.max(value, 0), 1);
  const fill = tone === 'danger' ? theme.colors.danger : tone === 'warning' ? theme.colors.warning : theme.colors.primary;
  const progress = useRef(new Animated.Value(reduce ? clamped : 0)).current;

  useEffect(() => {
    if (reduce) {
      progress.setValue(clamped);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: clamped,
      duration: 620,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [clamped, progress, reduce]);

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ now: Math.round(clamped * 100), min: 0, max: 100 }}
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: theme.colors.cardRaised }]}
    >
      <Animated.View
        style={{ height, borderRadius: height / 2, backgroundColor: fill, width }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', overflow: 'hidden' },
});
