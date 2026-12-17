import { View } from 'react-native';

import { RulerPicker } from '@/components/pickers';
import { Text } from '@/components/ui';
import { OnboardingFrame } from '@/features/onboarding/frame';
import { useOnboarding } from '@/features/onboarding/draft';

const kgLabel = (v: number) => String(Math.round(v));

/** 4 · Current weight: horizontal ruler in 0.1 kg steps with spring snapping. */
export default function WeightScreen() {
  const weightKg = useOnboarding((s) => s.weightKg);
  const set = useOnboarding((s) => s.set);
  return (
    <OnboardingFrame step="weight" title="What do you weigh now?" subtitle="Swipe the ruler. Small ticks are 100 g.">
      <View className="flex-1 justify-center gap-8">
        <View className="items-center">
          <Text variant="statHero" tabular>
            {weightKg.toFixed(1)}
            <Text variant="h2" tone="muted">
              {' '}
              kg
            </Text>
          </Text>
          <Text variant="caption" tone="muted" tabular>
            {(weightKg * 2.20462).toFixed(1)} lb
          </Text>
        </View>
        <RulerPicker
          min={30}
          max={250}
          step={0.1}
          value={weightKg}
          onChange={(v) => set({ weightKg: v })}
          majorEvery={10}
          midEvery={5}
          spacing={10}
          thickness={100}
          formatLabel={kgLabel}
          accessibilityLabel="Weight in kilograms"
        />
      </View>
    </OnboardingFrame>
  );
}
