import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

import { useReducedMotion } from '../../hooks/useReducedMotion';

interface RevealProps {
  children: ReactNode;
  /** Stagger the entrance by this many milliseconds. */
  delay?: number;
  duration?: number;
  /** Vertical distance (dp) the content travels while fading in. */
  offset?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Reveal — a one-shot fade + slide used to introduce cards and sections.
 * Native-driven, so it stays smooth while the JS thread loads data. Motion is
 * skipped entirely when the system asks for reduced animation.
 */
export function Reveal({ children, delay = 0, duration = 420, offset = 10, style }: RevealProps) {
  const reduce = useReducedMotion();
  const progress = useRef(new Animated.Value(reduce ? 1 : 0)).current;

  useEffect(() => {
    if (reduce) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      delay,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [delay, duration, progress, reduce]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
