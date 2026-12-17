import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { Text } from '@/components/ui';
import { usePalette } from '@/theme/use-palette';

import { CountUp } from './count-up';

const MIN = 15;
const MAX = 40;
const ZONES = [
  { from: 15, to: 18.5, key: 'water', label: 'Under' },
  { from: 18.5, to: 25, key: 'success', label: 'Healthy' },
  { from: 25, to: 30, key: 'warning', label: 'Over' },
  { from: 30, to: 40, key: 'danger', label: 'Obese' },
] as const;

/** BMI value → angle in degrees: 180 = far left (15), 0 = far right (40). */
const angleOf = (bmi: number) => 180 - ((Math.min(MAX, Math.max(MIN, bmi)) - MIN) / (MAX - MIN)) * 180;

function arc(cx: number, cy: number, r: number, fromDeg: number, toDeg: number) {
  const p = (deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy - r * Math.sin((deg * Math.PI) / 180)];
  const [x1, y1] = p(fromDeg);
  const [x2, y2] = p(toDeg);
  return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`;
}

type Props = { bmi: number; label: string; size?: number; delay?: number };

/** Semicircle BMI gauge: coloured zones, a needle that springs to the value, number counting up (PDF 8). */
export function BmiGauge({ bmi, label, size = 280, delay = 200 }: Props) {
  const c = usePalette();
  const reduced = useReducedMotion();
  const stroke = size * 0.075;
  const r = size / 2 - stroke;
  const cx = size / 2;
  const cy = size / 2;
  const needleLen = r - stroke * 0.9;

  const rot = useSharedValue(-90); // start pointing at the far left
  useEffect(() => {
    const target = 90 - angleOf(bmi);
    rot.set(reduced ? target : withDelay(delay, withSpring(target, { damping: 9, stiffness: 70, mass: 1 })));
  }, [bmi, delay, reduced, rot]);
  const needle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.get()}deg` }], transformOrigin: 'bottom' }));

  const zoneColor = { water: c.water, success: c.success, warning: c.warning, danger: c.danger } as const;
  const gap = 1.6; // degrees between zones

  return (
    <View style={{ width: size, alignItems: 'center' }} accessible accessibilityLabel={`BMI ${bmi.toFixed(1)}, ${label}`}>
      <View style={{ width: size, height: size / 2 + stroke }}>
        <Svg width={size} height={size / 2 + stroke}>
          {ZONES.map((z) => (
            <Path
              key={z.key}
              d={arc(cx, cy, r, angleOf(z.from) - (z.from === MIN ? 0 : gap / 2), angleOf(z.to) + (z.to === MAX ? 0 : gap / 2))}
              stroke={zoneColor[z.key]}
              strokeWidth={stroke}
              strokeLinecap="butt"
              fill="none"
            />
          ))}
          <Circle cx={cx} cy={cy} r={stroke * 0.55} fill={c.text} />
        </Svg>
        <Animated.View
          style={[
            { position: 'absolute', left: cx - 2.5, top: cy - needleLen, width: 5, height: needleLen, borderRadius: 3, backgroundColor: c.text },
            needle,
          ]}
        />
      </View>
      <View style={{ alignItems: 'center', marginTop: 4 }}>
        <CountUp value={bmi} decimals={1} delay={delay} duration={1000} variant="statHero" />
        <Text variant="label" tone="muted">
          BMI · {label}
        </Text>
      </View>
    </View>
  );
}
