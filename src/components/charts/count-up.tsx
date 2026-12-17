import { useEffect, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { Text, type TextTone } from '@/components/ui';
import type { TextVariant } from '@/theme/typography';

type Props = {
  value: number;
  /** ms before counting starts (to line up with a card's entrance). */
  delay?: number;
  duration?: number;
  decimals?: number;
  variant?: TextVariant;
  tone?: TextTone;
  color?: string;
  prefix?: string;
  suffix?: string;
};

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Number that counts up from 0 (PDF 8: "number counting up"). Jumps straight to the value with Reduce Motion. */
export function CountUp({ value, delay = 0, duration = 800, decimals = 0, variant = 'h1', tone, color, prefix = '', suffix = '' }: Props) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    let start = 0;
    const timer = setTimeout(() => {
      const tick = (t: number) => {
        if (!start) start = t;
        const p = Math.min(1, (t - start) / duration);
        setShown(value * easeOut(p));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [value, delay, duration, reduced]);

  const n = reduced ? value : shown;
  const text = decimals ? n.toFixed(decimals) : Math.round(n).toLocaleString();
  return (
    <Text variant={variant} tone={tone} color={color} tabular>
      {prefix}
      {text}
      {suffix}
    </Text>
  );
}
