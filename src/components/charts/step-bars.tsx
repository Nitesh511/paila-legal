import { useEffect, useState } from 'react';
import { Pressable, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Line, Rect } from 'react-native-svg';

import { Text } from '@/components/ui';
import { haptics } from '@/lib/feedback';
import { usePalette } from '@/theme/use-palette';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

export type StepBar = { key: string; label: string; value: number; current: boolean };

type Props = {
  bars: StepBar[];
  goal: number;
  selected: number | null;
  onSelect: (i: number | null) => void;
  height?: number;
};

/** Bars that grow from the baseline, a dashed goal line, tap a bar to read it. Re-key to replay the grow. */
export function StepBars({ bars, goal, selected, onSelect, height = 160 }: Props) {
  const c = usePalette();
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const t = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!w || reduced) return;
    t.set(withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [w, reduced, t]);

  const top = 8;
  const max = Math.max(goal * 1.15, ...bars.map((b) => b.value * 1.05), 1);
  const y = (v: number) => top + (1 - v / max) * (height - top);
  const slot = bars.length ? w / bars.length : 0;
  const barW = Math.max(3, slot * (bars.length > 12 ? 0.62 : 0.5));

  function press(e: GestureResponderEvent) {
    if (!slot) return;
    const i = Math.min(bars.length - 1, Math.max(0, Math.floor(e.nativeEvent.locationX / slot)));
    haptics.tick();
    onSelect(i === selected ? null : i);
  }

  return (
    <View style={{ gap: 6 }}>
      <Pressable onPress={press} accessibilityRole="button" accessibilityLabel="Steps chart. Tap a bar to see its value.">
        <View pointerEvents="none" style={{ height }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
          {w > 0 && (
            <Svg width={w} height={height}>
              <Line x1={0} x2={w} y1={height - 0.5} y2={height - 0.5} stroke={c.border} />
              {bars.map((b, i) => (
                <BarRect
                  key={b.key}
                  t={t}
                  x={i * slot + (slot - barW) / 2}
                  width={barW}
                  baseline={height}
                  top={b.value > 0 ? Math.min(y(b.value), height - 3) : height}
                  fill={c.primary}
                  opacity={selected == null ? (b.value >= goal || b.current ? 1 : 0.45) : i === selected ? 1 : 0.25}
                />
              ))}
              {goal > 0 && <Line x1={0} x2={w} y1={y(goal)} y2={y(goal)} stroke={c.energy} strokeWidth={1.5} strokeDasharray="5 5" />}
            </Svg>
          )}
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row' }}>
        {bars.map((b, i) => (
          <Text
            key={b.key}
            variant="caption"
            tone={i === selected || (selected == null && b.current) ? 'default' : 'muted'}
            numberOfLines={1}
            style={{ flex: 1, textAlign: 'center', fontSize: 11 }}>
            {b.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

type BarProps = { t: SharedValue<number>; x: number; width: number; baseline: number; top: number; fill: string; opacity: number };

function BarRect({ t, x, width, baseline, top, fill, opacity }: BarProps) {
  const props = useAnimatedProps(() => {
    const h = (baseline - top) * t.get();
    return { y: baseline - h, height: h };
  });
  return <AnimatedRect x={x} width={width} rx={Math.min(width / 2, 5)} fill={fill} opacity={opacity} animatedProps={props} />;
}
