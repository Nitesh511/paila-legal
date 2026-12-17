import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';

import { usePalette } from '@/theme/use-palette';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = { progress: number; size?: number; stroke?: number; color?: string; delay?: number; children?: ReactNode };

/** Ring that animates to `progress` (0–1). Used for steps on the plan reveal and Home. */
export function ProgressRing({ progress, size = 120, stroke = 12, color, delay = 0, children }: Props) {
  const c = usePalette();
  const reduced = useReducedMotion();
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const p = useSharedValue(reduced ? progress : 0);
  useEffect(() => {
    const to = Math.min(1, Math.max(0, progress));
    p.set(reduced ? to : withDelay(delay, withTiming(to, { duration: 900, easing: Easing.out(Easing.cubic) })));
  }, [progress, delay, reduced, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - p.get()) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surface2} strokeWidth={stroke} fill="none" />
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color ?? c.primary}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${C} ${C}`}
            animatedProps={props}
          />
        </G>
      </Svg>
      {children}
    </View>
  );
}
