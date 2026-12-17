import { useState } from 'react';
import { View } from 'react-native';

import { RulerPicker } from '@/components/pickers';
import { Button, Sheet, Text } from '@/components/ui';
import { usePalette } from '@/theme/use-palette';

const kgLabel = (v: number) => String(Math.round(v));

export function LogWeightSheet({ open, initialKg, onClose, onSave }: { open: boolean; initialKg: number; onClose: () => void; onSave: (kg: number) => void }) {
  const c = usePalette();
  const [kg, setKg] = useState(initialKg);
  return (
    <Sheet open={open} onClose={onClose} title="Log weight">
      <View className="items-center">
        <Text variant="statHero" tone="weight" tabular style={{ fontSize: 48, lineHeight: 54 }}>
          {kg.toFixed(1)}
          <Text variant="h3" tone="muted">
            {' '}
            kg
          </Text>
        </Text>
        <Text variant="caption" tone="muted">
          Tip: weigh yourself in the morning, before breakfast
        </Text>
      </View>
      {open && (
        <RulerPicker
          min={30}
          max={250}
          step={0.1}
          value={kg}
          onChange={setKg}
          majorEvery={10}
          midEvery={5}
          spacing={10}
          thickness={90}
          formatLabel={kgLabel}
          fadeColor={c.surface}
          accessibilityLabel="Weight in kilograms"
        />
      )}
      <Button label="Save weight" fullWidth onPress={() => onSave(kg)} />
    </Sheet>
  );
}
