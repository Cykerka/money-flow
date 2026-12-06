import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../../theme';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface ScreenProps {
  children: ReactNode;
  /** Scrollable screens (lists, forms); static screens stay in a View. */
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * Screen — the base layout of every screen: full background, safe areas on
 * all edges (notches, gesture bars — spec 3.1), optional scrolling, and a
 * max content width on tablets so the UI never stretches infinitely.
 *
 * The content fades in with a short upward drift when the screen mounts.
 */
export function Screen({ children, scroll = true, style, contentStyle }: ScreenProps) {
  const { theme, screen } = useTheme();
  const reduce = useReducedMotion();
  const enter = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const maxWidth = screen.isTablet ? 720 : Number.POSITIVE_INFINITY;

  useEffect(() => {
    if (reduce) {
      enter.setValue(1);
      return;
    }
    const animation = Animated.timing(enter, {
      toValue: 1,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [enter, reduce]);

  const inner = (
    <Animated.View
      style={[
        styles.content,
        !scroll && styles.fill,
        { maxWidth, paddingHorizontal: theme.spacing.l, paddingVertical: theme.spacing.l },
        contentStyle,
        {
          opacity: enter,
          transform: [
            { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.colors.background }, style]}
      edges={['top', 'bottom', 'left', 'right']}
    >
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flexGrow: 1 },
  content: { width: '100%', alignSelf: 'center' },
  fill: { flex: 1 },
});
