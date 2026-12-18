import { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { Text } from '@/components/ui';
import { fmtWeight, useUnit } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Props = { startKg: number; targetKg: number; targetDate: string; delay?: number; height?: number };

/** Weight line from today to the goal date that draws itself (PDF 8 plan reveal). */
export function WeightProjection({ startKg, targetKg, targetDate, delay = 0, height = 120 }: Props) {
  const c = usePalette();
  const u = useUnit();
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const t = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!w || reduced) return;
    t.set(withDelay(delay, withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.cubic) })));
  }, [w, delay, reduced, t]);

  const pad = 10;
  const top = startKg >= targetKg ? pad : height - pad;
  const bottom = startKg >= targetKg ? height - pad : pad;
  // gentle S-curve: faster at first, easing into the goal
  const d = w ? `M ${pad} ${top} C ${w * 0.35} ${top}, ${w * 0.45} ${bottom}, ${w - pad} ${bottom}` : '';
  const len = w * 1.3;
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - t.get()) }));
  const end = new Date(targetDate + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <View style={{ gap: 6 }}>
      <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height }}>
        {w > 0 && (
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id="wline" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={c.weight} stopOpacity={0.6} />
                <Stop offset="1" stopColor={c.weight} />
              </LinearGradient>
            </Defs>
            <Line x1={pad} y1={bottom} x2={w - pad} y2={bottom} stroke={c.border} strokeDasharray="4 6" />
            <AnimatedPath d={d} stroke="url(#wline)" strokeWidth={4} strokeLinecap="round" fill="none" strokeDasharray={`${len} ${len}`} animatedProps={props} />
            <Circle cx={pad} cy={top} r={6} fill={c.weight} />
            <Circle cx={w - pad} cy={bottom} r={7} fill={c.surface} stroke={c.weight} strokeWidth={3} />
          </Svg>
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View>
          <Text variant="bodyStrong" tabular>
            {fmtWeight(startKg, u)}
          </Text>
          <Text variant="caption" tone="muted">
            Today
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text variant="bodyStrong" tone="weight" tabular>
            {fmtWeight(targetKg, u)}
          </Text>
          <Text variant="caption" tone="muted">
            {end}
          </Text>
        </View>
      </View>
    </View>
  );
}
