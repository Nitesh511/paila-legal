import { CheckCircleIcon } from 'phosphor-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import { haptics, playSound } from '@/lib/feedback';
import { usePalette } from '@/theme/use-palette';

type Props = { title: string; description?: string; icon: ReactNode; selected: boolean; onPress: () => void };

/** Big selectable card (sex, activity level). */
export function OptionCard({ title, description, icon, selected, onPress }: Props) {
  const c = usePalette();
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={title}
      scaleTo={0.97}
      onPress={() => {
        haptics.tick();
        playSound('pop');
        onPress();
      }}>
      <View
        className={`flex-row items-center gap-4 rounded-[20px] border-2 p-4 ${selected ? 'border-primary bg-surface-2' : 'border-border bg-surface'}`}>
        <View className="h-12 w-12 items-center justify-center rounded-full bg-surface-2">{icon}</View>
        <View className="flex-1 gap-0.5">
          <Text variant="bodyStrong">{title}</Text>
          {description ? (
            <Text variant="caption" tone="muted">
              {description}
            </Text>
          ) : null}
        </View>
        {selected ? <CheckCircleIcon color={c.primary} size={26} weight="fill" /> : <View style={{ width: 26 }} />}
      </View>
    </PressableScale>
  );
}
