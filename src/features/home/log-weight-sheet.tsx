import { useState } from 'react';
import { View } from 'react-native';

import { WeightRuler } from '@/components/pickers';
import { Button, Sheet, Text } from '@/components/ui';
import { toWeight, useUnit, weightUnit } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

export function LogWeightSheet({ open, initialKg, onClose, onSave }: { open: boolean; initialKg: number; onClose: () => void; onSave: (kg: number) => void }) {
  const c = usePalette();
  const u = useUnit();
  const [kg, setKg] = useState(initialKg);
  return (
    <Sheet open={open} onClose={onClose} title="Log weight">
      <View className="items-center">
        <Text variant="statHero" tone="weight" tabular style={{ fontSize: 48, lineHeight: 54 }}>
          {toWeight(kg, u).toFixed(1)}
          <Text variant="h3" tone="muted">
            {' '}
            {weightUnit(u)}
          </Text>
        </Text>
        <Text variant="caption" tone="muted">
          Tip: weigh yourself in the morning, before breakfast
        </Text>
      </View>
      {open && <WeightRuler valueKg={kg} onChangeKg={setKg} thickness={90} fadeColor={c.surface} />}
      <Button label="Save weight" fullWidth onPress={() => onSave(kg)} />
    </Sheet>
  );
}
