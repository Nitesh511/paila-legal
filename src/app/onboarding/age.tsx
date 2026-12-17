import { InfoIcon } from 'phosphor-react-native';
import { View } from 'react-native';

import { WheelPicker } from '@/components/pickers';
import { Card, Text } from '@/components/ui';
import { OnboardingFrame } from '@/features/onboarding/frame';
import { useOnboarding } from '@/features/onboarding/draft';
import { usePalette } from '@/theme/use-palette';

const AGES = Array.from({ length: 100 - 13 + 1 }, (_, i) => 13 + i);

/** 2 · Age wheel. Under 18 gets a gentle note; the plan engine (Step 7) keeps their plan mild. */
export default function AgeScreen() {
  const c = usePalette();
  const age = useOnboarding((s) => s.age);
  const set = useOnboarding((s) => s.set);
  return (
    <OnboardingFrame
      step="age"
      title="How old are you?"
      subtitle="Your body burns energy differently with age."
      footer={
        // Space is always reserved, so the wheel never jumps when the note appears.
        <View style={{ minHeight: 76, justifyContent: 'flex-end' }}>
          {age < 18 ? (
          <Card className="flex-row items-center gap-3 p-4">
            <InfoIcon color={c.water} size={22} weight="duotone" />
            <Text variant="caption" tone="muted" className="flex-1">
              Under 18? We will keep your plan gentle. Please talk to a parent or doctor before trying to lose weight.
            </Text>
          </Card>
          ) : null}
        </View>
      }>
      <View className="flex-1 justify-center">
        <WheelPicker items={AGES} value={age} onChange={(v) => set({ age: v })} suffix="years" accessibilityLabel="Age" />
      </View>
    </OnboardingFrame>
  );
}
