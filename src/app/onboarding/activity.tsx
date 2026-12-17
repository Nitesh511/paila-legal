import { ArmchairIcon, BicycleIcon, PersonSimpleRunIcon, PersonSimpleWalkIcon } from 'phosphor-react-native';
import type { ComponentType } from 'react';
import { View } from 'react-native';

import { OptionCard } from '@/components/pickers';
import { OnboardingFrame } from '@/features/onboarding/frame';
import { useOnboarding, type ActivityLevel } from '@/features/onboarding/draft';
import { usePalette } from '@/theme/use-palette';

type IconC = ComponentType<{ color?: string; size?: number; weight?: 'duotone' }>;

const LEVELS: { key: ActivityLevel; title: string; description: string; Icon: IconC }[] = [
  { key: 'sedentary', title: 'Mostly sitting', description: 'Desk job, little exercise', Icon: ArmchairIcon },
  { key: 'light', title: 'Lightly active', description: 'Walks or light exercise 1–3 days a week', Icon: PersonSimpleWalkIcon },
  { key: 'moderate', title: 'Moderately active', description: 'Exercise 3–5 days a week', Icon: BicycleIcon },
  { key: 'active', title: 'Very active', description: 'Hard exercise 6–7 days a week or a physical job', Icon: PersonSimpleRunIcon },
];

/** 7 · Activity level → TDEE factor (PDF section 5). */
export default function ActivityScreen() {
  const c = usePalette();
  const activity = useOnboarding((s) => s.activity);
  const set = useOnboarding((s) => s.set);
  return (
    <OnboardingFrame step="activity" title="How active are you?" subtitle="Think about a normal week." canContinue={!!activity} continueLabel="See my plan">
      <View className="gap-3">
        {LEVELS.map(({ key, title, description, Icon }) => (
          <OptionCard
            key={key}
            title={title}
            description={description}
            icon={<Icon color={activity === key ? c.primary : c.muted} size={26} weight="duotone" />}
            selected={activity === key}
            onPress={() => set({ activity: key })}
          />
        ))}
      </View>
    </OnboardingFrame>
  );
}
