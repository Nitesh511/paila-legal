import { View } from 'react-native';

import { WeightRuler } from '@/components/pickers';
import { Card, Text } from '@/components/ui';
import { OnboardingFrame } from '@/features/onboarding/frame';
import { useOnboarding } from '@/features/onboarding/draft';
import { fmtHeight, fmtWeightChange, toWeight, useUnit, weightUnit } from '@/lib/units';

const round1 = (v: number) => Math.round(v * 10) / 10;

/** 5 · Target weight: same ruler, with the difference shown live. */
export default function TargetScreen() {
  const { weightKg, heightCm, targetKg, set } = useOnboarding();
  const u = useUnit();
  const target = targetKg ?? round1(weightKg * 0.92);
  const diff = round1(target - weightKg);
  const m = heightCm / 100;
  const healthyMin = round1(18.5 * m * m);
  const healthyMax = round1(24.9 * m * m);

  const diffLabel = Math.abs(diff) < 0.5 ? 'Keep my weight' : fmtWeightChange(diff, u);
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
            A healthy range for {fmtHeight(heightCm, u)} is about {toWeight(healthyMin, u).toFixed(1)}–{toWeight(healthyMax, u).toFixed(1)} {weightUnit(u)} (BMI 18.5–24.9).
          </Text>
        </Card>
      }>
      <View className="flex-1 justify-center gap-8">
        <View className="items-center gap-2">
          <Text variant="statHero" tabular>
            {toWeight(target, u).toFixed(1)}
            <Text variant="h2" tone="muted">
              {' '}
              {weightUnit(u)}
            </Text>
          </Text>
          <View className="rounded-full bg-surface-2 px-4 py-1.5">
            <Text variant="label" tone={tone} tabular>
              {diffLabel}
            </Text>
          </View>
        </View>
        <WeightRuler valueKg={target} onChangeKg={(kg) => set({ targetKg: kg })} />
      </View>
    </OnboardingFrame>
  );
}
