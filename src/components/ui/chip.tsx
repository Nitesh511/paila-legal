import { View } from 'react-native';

import { haptics, playSound } from '@/lib/feedback';

import { PressableScale } from './pressable-scale';
import { Text } from './text';

type Props = { label: string; selected?: boolean; onPress?: () => void; emoji?: string };

/** Selectable chip (theme choice, activity level...). Radius 10. */
export function Chip({ label, selected, onPress, emoji }: Props) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        haptics.tick();
        playSound('pop');
        onPress?.();
      }}>
      <View
        className={`flex-row items-center gap-1.5 rounded-[10px] border px-4 py-2.5 ${
          selected ? 'border-primary bg-primary' : 'border-border bg-surface-2'
        }`}>
        {emoji ? <Text variant="label">{emoji}</Text> : null}
        <Text variant="label" tone={selected ? 'onPrimary' : 'default'}>
          {label}
        </Text>
      </View>
    </PressableScale>
  );
}
