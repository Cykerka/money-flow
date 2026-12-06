import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';

import { useT } from '../i18n';
import { useScreen, useTheme } from '../theme';
import { AppText } from './ui/AppText';

interface OpeningSplashProps {
  /** True once the data store, settings and auth state are hydrated. */
  ready: boolean;
  onDone: () => void;
  /** Minimum time the brand stays on screen (ms), even on a fast device. */
  minimumMs?: number;
}

/**
 * OpeningSplash — the branded cold-start moment. It mirrors the native
 * splash (same artwork, same background, logo centred at 288dp) and adds a
 * soft pulse, a tagline and loading dots. It then waits for hydration and
 * fades away, so the name is actually seen instead of flashing by.
 */
export function OpeningSplash({ ready, onDone, minimumMs = 2400 }: OpeningSplashProps) {
  const { theme, screen } = useTheme();
  const t = useT();
  const startedAt = useRef(Date.now()).current;
  const finished = useRef(false);

  const fade = useRef(new Animated.Value(1)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const caption = useRef(new Animated.Value(0)).current;
  const captionShift = useRef(new Animated.Value(12)).current;
  const dotA = useRef(new Animated.Value(0.25)).current;
  const dotB = useRef(new Animated.Value(0.25)).current;
  const dotC = useRef(new Animated.Value(0.25)).current;

  const size = screen.isLandscape
    ? Math.min(210, Math.round(screen.height * 0.46))
    : Math.min(288, Math.round(screen.width * 0.8));
  // Place the tagline clearly below the logo tile so it never collides with
  // the wordmark (the tile ends ~144dp below centre at portrait size).
  const captionTop = Math.round(size * 0.281) + 74;

  useEffect(() => {
    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: 1900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: 1900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 2300,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    const dotLoops = [dotA, dotB, dotC].map((dot, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 170),
          Animated.timing(dot, { toValue: 1, duration: 260, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0.25, duration: 520, useNativeDriver: true }),
          Animated.delay((2 - index) * 170),
        ]),
      ),
    );

    breatheLoop.start();
    pulseLoop.start();
    dotLoops.forEach((loop) => loop.start());

    Animated.parallel([
      Animated.timing(caption, {
        toValue: 1,
        delay: 320,
        duration: 720,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(captionShift, {
        toValue: 0,
        delay: 320,
        duration: 720,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    return () => {
      breatheLoop.stop();
      pulseLoop.stop();
      dotLoops.forEach((loop) => loop.stop());
    };
  }, [breathe, caption, captionShift, dotA, dotB, dotC, pulse]);

  useEffect(() => {
    if (!ready) return;
    const remaining = Math.max(0, minimumMs - (Date.now() - startedAt));
    const timer = setTimeout(() => {
      if (finished.current) return;
      finished.current = true;
      Animated.timing(fade, {
        toValue: 0,
        duration: 420,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }).start(() => onDone());
    }, remaining);
    return () => clearTimeout(timer);
  }, [fade, minimumMs, onDone, ready, startedAt]);

  const iconScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.018] });
  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1.22] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.32, 0] });

  return (
    <Animated.View
      pointerEvents="auto"
      style={[styles.root, { backgroundColor: theme.colors.background, opacity: fade }]}
    >
      <View style={styles.center}>
        <View style={{ width: size, height: size }}>
          <Animated.View
            style={[
              styles.ring,
              {
                borderColor: 'rgba(242,193,78,0.45)',
                opacity: ringOpacity,
                transform: [{ scale: ringScale }],
              },
            ]}
          />
          <View style={styles.tile}>
            <Animated.Image
              source={require('../../assets/splash-icon.png')}
              resizeMode="contain"
              style={{ width: size, height: size, transform: [{ scale: iconScale }] }}
            />
          </View>
        </View>
      </View>

      <Animated.View
        style={[
          styles.caption,
          {
            top: '50%',
            marginTop: captionTop,
            opacity: caption,
            transform: [{ translateY: captionShift }],
          },
        ]}
      >
        <AppText variant="label" color="secondary" center style={styles.tagline} numberOfLines={2}>
          {t('splashTagline')}
        </AppText>
      </Animated.View>

      <Animated.View style={[styles.dots, { bottom: screen.isLandscape ? 20 : 56, opacity: caption }]}>
        {[dotA, dotB, dotC].map((dot, index) => (
          <Animated.View
            key={index}
            style={[
              styles.dot,
              {
                backgroundColor: theme.colors.primary,
                opacity: dot,
                transform: [{ scale: dot.interpolate({ inputRange: [0.25, 1], outputRange: [0.85, 1] }) }],
              },
            ]}
          />
        ))}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 200,
    elevation: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tile: { flex: 1, borderRadius: 30, overflow: 'hidden', backgroundColor: '#050505' },
  ring: {
    position: 'absolute',
    left: -20,
    top: -20,
    right: -20,
    bottom: -20,
    borderWidth: 1,
    borderRadius: 999,
  },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  tagline: { letterSpacing: 3 },
  dots: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
