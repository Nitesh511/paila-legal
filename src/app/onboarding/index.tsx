import { GenderFemaleIcon, GenderMaleIcon } from 'phosphor-react-native';
import { View } from 'react-native';

import { OptionCard } from '@/components/pickers';
import { OnboardingFrame } from '@/features/onboarding/frame';
import { useOnboarding } from '@/features/onboarding/draft';
import { usePalette } from '@/theme/use-palette';

/** 1 · Sex – needed for the calorie formula (Mifflin-St Jeor, PDF section 5). */
export default function SexScreen() {
  const c = usePalette();
  const sex = useOnboarding((s) => s.sex);
  const set = useOnboarding((s) => s.set);
  return (
    <OnboardingFrame step="sex" title="Let's build your plan" subtitle="First, which body should we calculate calories for?" canContinue={!!sex}>
      <View className="gap-3">
        <OptionCard
          title="Male"
          description="Uses the male calorie formula"
          icon={<GenderMaleIcon color={c.water} size={26} weight="bold" />}
          selected={sex === 'male'}
          onPress={() => set({ sex: 'male' })}
        />
        <OptionCard
          title="Female"
          description="Uses the female calorie formula"
          icon={<GenderFemaleIcon color={c.weight} size={26} weight="bold" />}
          selected={sex === 'female'}
          onPress={() => set({ sex: 'female' })}
        />
      </View>
    </OnboardingFrame>
  );
}
