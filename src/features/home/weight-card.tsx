import { ScalesIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { Button, Card, Text } from '@/components/ui';
import { fmtWeight, fmtWeightChange, toWeight, useUnit, weightUnit } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

type Props = { weights: number[]; startKg?: number; targetKg?: number; onLog: () => void };

/** Latest weight, change since start and a sparkline of recent logs, with the goal as a dashed line. */
export function WeightCard({ weights, startKg, targetKg, onLog }: Props) {
  const c = usePalette();
  const u = useUnit();
  const latest = weights.at(-1);
  const change = latest != null && startKg != null ? latest - startKg : null;
  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-2">
        <ScalesIcon color={c.weight} size={24} weight="duotone" />
        <Text variant="label" tone="muted" className="flex-1">
          Weight
        </Text>
        <Button label="Log weight" size="sm" variant="secondary" onPress={onLog} />
      </View>
      <View className="flex-row items-end gap-4">
        <View>
          <Text variant="h1" tone="weight" tabular>
            {latest != null ? toWeight(latest, u).toFixed(1) : '–'}
            <Text variant="label" tone="muted">
              {' '}
              {weightUnit(u)}
            </Text>
          </Text>
          {change != null && (
            <Text variant="caption" tone={change <= 0 ? 'success' : 'muted'} tabular>
              {Math.abs(change) < 0.05 ? 'Same as start' : `${fmtWeightChange(change, u)} since start`}
            </Text>
          )}
        </View>
        <View className="flex-1">
          <Sparkline values={weights} target={targetKg} color={c.weight} guide={c.border} />
        </View>
      </View>
      {targetKg != null && (
        <Text variant="caption" tone="muted" tabular>
          Goal {fmtWeight(targetKg, u)}
          {latest != null ? ` · ${fmtWeight(Math.abs(latest - targetKg), u)} to go` : ''}
        </Text>
      )}
    </Card>
  );
}

function Sparkline({ values, target, color, guide }: { values: number[]; target?: number; color: string; guide: string }) {
  const [w, setW] = useState(0);
  const h = 56;
  const pad = 6;
  const all = target != null ? [...values, target] : values;
  const min = Math.min(...all) - 0.5;
  const max = Math.max(...all) + 0.5;
  const y = (v: number) => pad + (1 - (v - min) / (max - min || 1)) * (h - pad * 2);
  const x = (i: number) => (values.length < 2 ? w / 2 : pad + (i / (values.length - 1)) * (w - pad * 2));
  const points = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  return (
    <View style={{ height: h }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && values.length > 0 && (
        <Svg width={w} height={h}>
          {target != null && <Line x1={0} x2={w} y1={y(target)} y2={y(target)} stroke={guide} strokeWidth={1.5} strokeDasharray="4 5" />}
          {values.length > 1 && <Polyline points={points} stroke={color} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
          <Circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={4.5} fill={color} />
        </Svg>
      )}
    </View>
  );
}
