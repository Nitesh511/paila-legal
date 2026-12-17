import { useState } from 'react';
import { View } from 'react-native';

import { RulerPicker } from '@/components/pickers';
import { Button, Chip, Sheet, Text } from '@/components/ui';
import type { CalorieLog } from '@/lib/db';
import { usePalette } from '@/theme/use-palette';

type Meal = NonNullable<CalorieLog['meal']>;
const MEALS: { key: Meal; label: string; emoji: string }[] = [
  { key: 'breakfast', label: 'Breakfast', emoji: '🍳' },
  { key: 'lunch', label: 'Lunch', emoji: '🍛' },
  { key: 'dinner', label: 'Dinner', emoji: '🍲' },
  { key: 'snack', label: 'Snack', emoji: '🍎' },
];
const QUICK = [100, 250, 400, 600];
const kcalLabel = (v: number) => String(v);

function mealForNow(): Meal {
  const h = new Date().getHours();
  if (h < 11) return 'breakfast';
  if (h < 16) return 'lunch';
  if (h < 21) return 'dinner';
  return 'snack';
}

/** Manual calorie entry (MVP – a food database comes later, PDF 11). */
export function AddFoodSheet({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (kcal: number, meal: Meal) => void }) {
  const c = usePalette();
  const [kcal, setKcal] = useState(300);
  const [meal, setMeal] = useState<Meal>(mealForNow);
  return (
    <Sheet open={open} onClose={onClose} title="Add food">
      <View className="flex-row flex-wrap gap-2">
        {MEALS.map((m) => (
          <Chip key={m.key} label={m.label} emoji={m.emoji} selected={meal === m.key} onPress={() => setMeal(m.key)} />
        ))}
      </View>
      <View className="items-center">
        <Text variant="statHero" tone="energy" tabular style={{ fontSize: 48, lineHeight: 54 }}>
          {kcal}
          <Text variant="h3" tone="muted">
            {' '}
            kcal
          </Text>
        </Text>
      </View>
      {open && (
        <RulerPicker
          min={0}
          max={2000}
          step={10}
          value={kcal}
          onChange={setKcal}
          majorEvery={10}
          midEvery={5}
          spacing={12}
          thickness={84}
          formatLabel={kcalLabel}
          fadeColor={c.surface}
          accessibilityLabel="Calories"
        />
      )}
      <View className="flex-row flex-wrap gap-2">
        {QUICK.map((q) => (
          <Chip key={q} label={`${q}`} selected={kcal === q} onPress={() => setKcal(q)} />
        ))}
      </View>
      <Button label={`Add ${kcal} kcal`} fullWidth disabled={kcal <= 0} onPress={() => onSave(kcal, meal)} />
    </Sheet>
  );
}
