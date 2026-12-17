import { View } from 'react-native';

import { RulerPicker } from '@/components/pickers';
import { Card, Text } from '@/components/ui';
import { OnboardingFrame } from '@/features/onboarding/frame';
import { useOnboarding } from '@/features/onboarding/draft';

const kgLabel = (v: number) => String(Math.round(v));

const round1 = (v: number) => Math.round(v * 10) / 10;

/** 5 · Target weight: same ruler, with the difference shown live. */
export default function TargetScreen() {
  const { weightKg, heightCm, targetKg, set } = useOnboarding();
  const target = targetKg ?? round1(weightKg * 0.92);
  const diff = round1(target - weightKg);
  const m = heightCm / 100;
  const healthyMin = round1(18.5 * m * m);
  const healthyMax = round1(24.9 * m * m);

  const diffLabel = Math.abs(diff) < 0.5 ? 'Keep my weight' : `${diff > 0 ? '+' : '−'}${Math.abs(diff).toFixed(1)} kg`;
  const tone = Math.abs(diff) < 0.5 ? 'muted' : diff < 0 ? 'primary' : 'weight';

  return (
    <OnboardingFrame
      step="target"
      title="What is your goal weight?"
      subtitle="Pick a weight you would feel great at."
      onContinue={() => targetKg == null && set({ targetKg: target })}
      footer={
        <Card className="p-4">
          <Text variant="caption" tone="muted">
            A healthy range for {heightCm} cm is about {healthyMin}–{healthyMax} kg (BMI 18.5–24.9).
          </Text>
        </Card>
      }>
      <View className="flex-1 justify-center gap-8">
        <View className="items-center gap-2">
          <Text variant="statHero" tabular>
            {target.toFixed(1)}
            <Text variant="h2" tone="muted">
              {' '}
              kg
            </Text>
          </Text>
          <View className="rounded-full bg-surface-2 px-4 py-1.5">
            <Text variant="label" tone={tone} tabular>
              {diffLabel}
            </Text>
          </View>
        </View>
        <RulerPicker
          min={30}
          max={250}
          step={0.1}
          value={target}
          onChange={(v) => set({ targetKg: v })}
          majorEvery={10}
          midEvery={5}
          spacing={10}
          thickness={100}
          formatLabel={kgLabel}
          accessibilityLabel="Goal weight in kilograms"
        />
      </View>
    </OnboardingFrame>
  );
}
