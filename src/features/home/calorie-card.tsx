import { FireIcon, PlusIcon } from 'phosphor-react-native';
import { View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { usePalette } from '@/theme/use-palette';

type Props = { eaten: number; burned: number; target: number; onAdd: () => void };

/** Calories in vs target, plus calories burned on walks (PDF 8 "kcal in/out bars"). */
export function CalorieCard({ eaten, burned, target, onAdd }: Props) {
  const c = usePalette();
  const budget = target + burned;
  const left = budget - eaten;
  const over = left < 0;
  const pct = budget > 0 ? Math.min(1, eaten / budget) : 0;
  return (
    <Card className="gap-4">
      <View className="flex-row items-center gap-2">
        <FireIcon color={c.energy} size={24} weight="duotone" />
        <Text variant="label" tone="muted" className="flex-1">
          Calories
        </Text>
        <Button label="Add food" size="sm" variant="secondary" icon={<PlusIcon color={c.primary} size={16} weight="bold" />} onPress={onAdd} />
      </View>
      <View className="flex-row items-end justify-between">
        <View>
          <Text variant="h1" tone={over ? 'danger' : 'energy'} tabular>
            {Math.abs(left).toLocaleString()}
          </Text>
          <Text variant="caption" tone="muted">
            {over ? 'kcal over today' : 'kcal left today'}
          </Text>
        </View>
        <View className="items-end">
          <Text variant="label" tabular>
            {eaten.toLocaleString()} eaten
          </Text>
          <Text variant="caption" tone="muted" tabular>
            {burned ? `+${burned.toLocaleString()} from walks · ` : ''}goal {target.toLocaleString()}
          </Text>
        </View>
      </View>
      <View className="h-3 overflow-hidden rounded-full bg-surface-2">
        <View style={{ width: `${pct * 100}%`, height: '100%', borderRadius: 999, backgroundColor: over ? c.danger : c.energy }} />
      </View>
    </Card>
  );
}
