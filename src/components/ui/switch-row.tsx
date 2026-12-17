import { Switch, View } from 'react-native';

import { haptics } from '@/lib/feedback';
import { usePalette } from '@/theme/use-palette';

import { Text } from './text';

type Props = { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void };

export function SwitchRow({ label, hint, value, onChange }: Props) {
  const c = usePalette();
  return (
    <View className="flex-row items-center justify-between gap-4 py-1">
      <View className="flex-1">
        <Text variant="bodyStrong">{label}</Text>
        {hint ? (
          <Text variant="caption" tone="muted">
            {hint}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          haptics.tick();
          onChange(v);
        }}
        trackColor={{ true: c.primary, false: c.border }}
        thumbColor={c.surface}
      />
    </View>
  );
}
