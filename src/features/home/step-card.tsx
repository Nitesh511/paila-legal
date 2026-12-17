import { FootprintsIcon, HeartbeatIcon } from 'phosphor-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { ProgressRing } from '@/components/charts';
import { Card, Text } from '@/components/ui';
import { usePalette } from '@/theme/use-palette';

/** Rough kcal burned by walking steps (~0.04 kcal per step for an average adult). */
const KCAL_PER_STEP = 0.04;

export function StepCard({ steps, goal, footer }: { steps: number; goal: number; footer?: ReactNode }) {
  const c = usePalette();
  const pct = goal > 0 ? steps / goal : 0;
  const done = pct >= 1;
  return (
    <Card className="items-center gap-3 py-6">
      <ProgressRing progress={pct} size={210} stroke={18} color={done ? c.success : c.primary}>
        <View className="items-center">
          <FootprintsIcon color={done ? c.success : c.primary} size={28} weight="duotone" />
          <Text variant="statHero" tabular style={{ fontSize: 48, lineHeight: 54 }}>
            {steps.toLocaleString()}
          </Text>
          <Text variant="label" tone="muted" tabular>
            of {goal.toLocaleString()} steps
          </Text>
        </View>
      </ProgressRing>
      <View className="flex-row gap-6">
        <Text variant="label" tone={done ? 'success' : 'muted'}>
          {done ? 'Goal reached! 🎉' : `${Math.max(0, goal - steps).toLocaleString()} to go`}
        </Text>
        <View className="flex-row items-center gap-1">
          <HeartbeatIcon color={c.energy} size={16} weight="duotone" />
          <Text variant="label" tone="muted" tabular>
            ~{Math.round(steps * KCAL_PER_STEP)} kcal
          </Text>
        </View>
      </View>
      {footer}
    </Card>
  );
}
