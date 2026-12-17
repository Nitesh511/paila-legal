import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { RulerPicker } from '@/components/pickers';
import { Text } from '@/components/ui';
import { OnboardingFrame } from '@/features/onboarding/frame';
import { useOnboarding } from '@/features/onboarding/draft';
import { usePalette } from '@/theme/use-palette';

const MIN = 100;
const MAX = 230;

/** 3 · Height: vertical ruler (tick per cm) and a figure that grows (PDF section 8). */
export default function HeightScreen() {
  const heightCm = useOnboarding((s) => s.heightCm);
  const set = useOnboarding((s) => s.set);
  return (
    <OnboardingFrame step="height" title="How tall are you?" subtitle="Scroll the ruler. Each tick is 1 cm.">
      <View className="flex-1 flex-row gap-2 pb-2">
        <View className="flex-1 items-center justify-end">
          <View className="absolute left-0 right-0 top-2 items-center">
            <Text variant="statHero" tabular>
              {heightCm}
              <Text variant="h2" tone="muted">
                {' '}
                cm
              </Text>
            </Text>
            <Text variant="caption" tone="muted" tabular>
              {cmToFeet(heightCm)}
            </Text>
          </View>
          <GrowingFigure heightCm={heightCm} />
        </View>
        <RulerPicker
          orientation="vertical"
          min={MIN}
          max={MAX}
          step={1}
          value={heightCm}
          onChange={(v) => set({ heightCm: v })}
          majorEvery={10}
          midEvery={5}
          spacing={12}
          thickness={110}
          accessibilityLabel="Height in centimetres"
        />
      </View>
    </OnboardingFrame>
  );
}

function cmToFeet(cm: number) {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)} ft ${inches % 12} in`;
}

/** Simple person silhouette that springs taller or shorter with the chosen height. */
function GrowingFigure({ heightCm }: { heightCm: number }) {
  const c = usePalette();
  const reduced = useReducedMotion();
  const scale = useSharedValue(heightCm / MAX);
  useEffect(() => {
    const target = 0.35 + 0.65 * ((heightCm - MIN) / (MAX - MIN));
    scale.set(reduced ? target : withSpring(target, { damping: 14, stiffness: 140 }));
  }, [heightCm, reduced, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }], transformOrigin: 'bottom' }));
  return (
    <Animated.View style={[{ width: 120, height: 300 }, style]}>
      <Svg width={120} height={300} viewBox="0 0 40 100">
        <Defs>
          <LinearGradient id="figure" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.primary} />
            <Stop offset="1" stopColor={c.primaryDeep} />
          </LinearGradient>
        </Defs>
        <Circle cx={20} cy={9} r={7.5} fill="url(#figure)" />
        <Path d="M10 22 Q20 17 30 22 L33 52 Q33 55 30 55 L28.5 55 L27.5 98 Q27.5 100 25 100 L22 100 L20 62 L18 100 L15 100 Q12.5 100 12.5 98 L11.5 55 L10 55 Q7 55 7 52 Z" fill="url(#figure)" />
      </Svg>
    </Animated.View>
  );
}
