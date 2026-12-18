import { View } from 'react-native';

import { WeightRuler } from '@/components/pickers';
import { Text } from '@/components/ui';
import { OnboardingFrame } from '@/features/onboarding/frame';
import { useOnboarding } from '@/features/onboarding/draft';
import { UnitToggle } from '@/features/settings/units';
import { fmtWeight, toWeight, useUnit, weightUnit } from '@/lib/units';

/** 4 · Current weight: horizontal ruler (0.1 kg or 0.2 lb ticks) with spring snapping. */
export default function WeightScreen() {
  const weightKg = useOnboarding((s) => s.weightKg);
  const set = useOnboarding((s) => s.set);
  const u = useUnit();
  return (
    <OnboardingFrame step="weight" title="What do you weigh now?" subtitle={`Swipe the ruler. Small ticks are ${u === 'imperial' ? '0.2 lb' : '100 g'}.`}>
      <View className="flex-1 justify-center gap-8">
        <View className="items-center gap-3">
          <View className="items-center">
            <Text variant="statHero" tabular>
              {toWeight(weightKg, u).toFixed(1)}
              <Text variant="h2" tone="muted">
                {' '}
                {weightUnit(u)}
              </Text>
            </Text>
            <Text variant="caption" tone="muted" tabular>
              {fmtWeight(weightKg, u === 'imperial' ? 'metric' : 'imperial')}
            </Text>
          </View>
          <UnitToggle labels={{ metric: 'kg', imperial: 'lb' }} />
        </View>
        <WeightRuler valueKg={weightKg} onChangeKg={(kg) => set({ weightKg: kg })} />
      </View>
    </OnboardingFrame>
  );
}
