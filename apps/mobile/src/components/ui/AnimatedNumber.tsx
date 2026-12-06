import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, type TextProps } from 'react-native';
import { useTheme } from '../../theme';
import { formatMoney } from '../../utils/format';
import { useI18nStore } from '../../i18n';

interface AnimatedNumberProps extends Omit<TextProps, 'children'> {
  /** Integer cents (engine money type). Never a float. */
  cents: number;
  currency?: string;
  /** Animation duration in ms. */
  duration?: number;
  variant?: 'display' | 'title' | 'heading' | 'body';
  color?: string;
  testID?: string;
}

/**
 * AnimatedNumber — counts up from the previous value to the new one (Reanimated-free, works on JS thread).
 * Renders the exact engine value at rest; intermediate frames are eased (cubic-out).
 */
export function AnimatedNumber({ cents, currency = 'EUR', duration = 700, variant = 'display', color, testID, ...rest }: AnimatedNumberProps) {
  const { theme } = useTheme();
  const locale = useI18nStore((s) => s.locale);
  const prev = useRef(0);
  const [value, setValue] = useState(cents);

  useEffect(() => {
    const from = prev.current;
    const to = cents;
    prev.current = to;
    if (from === to) return;
    let raf = 0;
    const start = Date.now();
    const tick = () => {
      const k = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      setValue(Math.round(from + (to - from) * eased));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cents, duration]);

  const style = [theme.typography[variant], color ? { color } : null, styles.num, rest.style];

  return (
    <Text
      {...rest}
      testID={testID}
      style={style}
      maxFontSizeMultiplier={1.3}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.6}
    >
      {formatMoney(value, currency, locale)}
    </Text>
  );
}

const styles = StyleSheet.create({
  num: { fontVariant: ['tabular-nums'] as unknown as never },
});
