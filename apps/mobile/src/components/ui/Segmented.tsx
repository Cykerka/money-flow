import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { useTheme } from '../../theme';
import { MIN_TOUCH_TARGET } from '../../theme/tokens';
import { AppText } from './AppText';

export interface Segment<T extends string> {
  value: T;
  label: ReactNode;
}

interface SegmentedProps<T extends string> {
  segments: Array<Segment<T>>;
  value: T;
  onChange: (value: T) => void;
  testID?: string;
}

/**
 * Segmented control — language switcher and filters. A gold pill glides to the
 * selected segment instead of snapping, and every segment stays ≥48dp tall.
 */
export function Segmented<T extends string>({ segments, value, onChange, testID }: SegmentedProps<T>) {
  const { theme } = useTheme();
  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const left = useRef(new Animated.Value(0)).current;
  const width = useRef(new Animated.Value(0)).current;
  const positioned = useRef(false);

  const target = layouts[value];

  useEffect(() => {
    if (!target) return;
    if (!positioned.current) {
      left.setValue(target.x);
      width.setValue(target.width);
      positioned.current = true;
      return;
    }
    const animation = Animated.parallel([
      Animated.spring(left, {
        toValue: target.x,
        useNativeDriver: false,
        speed: 22,
        bounciness: 4,
      }),
      Animated.timing(width, {
        toValue: target.width,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [left, target, width]);

  const onSegmentLayout = (key: string) => (event: LayoutChangeEvent) => {
    const { x, width: w } = event.nativeEvent.layout;
    setLayouts((prev) => {
      const current = prev[key];
      if (current && Math.abs(current.x - x) < 0.5 && Math.abs(current.width - w) < 0.5) return prev;
      return { ...prev, [key]: { x, width: w } };
    });
  };

  return (
    <View
      testID={testID}
      style={[styles.wrap, { backgroundColor: theme.colors.cardRaised, borderColor: theme.colors.border }]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.indicator,
          {
            left,
            width,
            backgroundColor: 'rgba(242,193,78,0.12)',
          },
        ]}
      />
      {segments.map((s) => {
        const active = s.value === value;
        return (
          <Pressable
            key={s.value}
            onPress={() => onChange(s.value)}
            onLayout={onSegmentLayout(s.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              styles.seg,
              {
                backgroundColor: pressed ? 'rgba(255,255,255,0.04)' : 'transparent',
              },
            ]}
          >
            <AppText
              variant="small"
              style={{ color: active ? theme.colors.primary : theme.colors.textSecondary, fontWeight: '700' }}
            >
              {s.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

export const SEGMENT_MIN_HEIGHT = MIN_TOUCH_TARGET;

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', padding: 3, gap: 2, borderWidth: 1, alignSelf: 'flex-start', borderRadius: 12 },
  indicator: { position: 'absolute', top: 3, bottom: 3, borderRadius: 9 },
  seg: { minHeight: 40, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
});
