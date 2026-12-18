import { DropIcon } from 'phosphor-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Button, Card, PressableScale, Text } from '@/components/ui';
import { fmtGlass, fmtWater, useUnit } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

type Props = { ml: number; goalMl: number; onAdd: () => void; onUndo: () => void };

const GLASS = 250;

/** Tap the next empty glass to drink 250 ml; tap the last full one to undo (PDF 8). */
export function WaterCard({ ml, goalMl, onAdd, onUndo }: Props) {
  const c = usePalette();
  const u = useUnit();
  const goalGlasses = Math.max(1, Math.round(goalMl / GLASS));
  const full = Math.floor(ml / GLASS);
  const extra = Math.max(0, full - goalGlasses);
  return (
    <Card className="gap-4">
      <View className="flex-row items-center gap-2">
        <DropIcon color={c.water} size={24} weight="duotone" />
        <Text variant="label" tone="muted" className="flex-1">
          Water
        </Text>
        <Text variant="h3" tone="water" tabular>
          {u === 'imperial' ? `${fmtWater(ml, u).replace(' fl oz', '')} / ${fmtWater(goalMl, u)}` : `${(ml / 1000).toFixed(2)} / ${(goalMl / 1000).toFixed(1)} L`}
        </Text>
      </View>
      <View className="flex-row flex-wrap gap-2.5">
        {Array.from({ length: goalGlasses }, (_, i) => (
          <Glass
            key={i}
            filled={i < full}
            onPress={i >= full ? onAdd : i === full - 1 ? onUndo : undefined}
            label={i >= full ? 'Add a glass of water' : i === full - 1 ? 'Undo last glass' : `Glass ${i + 1}, full`}
          />
        ))}
      </View>
      <View className="flex-row items-center justify-between">
        <Text variant="caption" tone="muted">
          {full >= goalGlasses ? `Goal reached${extra ? ` · +${extra} extra` : ''} 💧` : `Tap a glass to add ${fmtGlass(GLASS, u)} · tap the last full one to undo`}
        </Text>
        {full >= goalGlasses && <Button label={`+${fmtGlass(GLASS, u)}`} size="sm" variant="secondary" onPress={onAdd} />}
      </View>
    </Card>
  );
}

function Glass({ filled, onPress, label }: { filled: boolean; onPress?: () => void; label: string }) {
  const c = usePalette();
  const reduced = useReducedMotion();
  const level = useSharedValue(filled ? 1 : 0);
  const pop = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      level.set(filled ? 1 : 0);
      return;
    }
    level.set(withTiming(filled ? 1 : 0, { duration: filled ? 520 : 260 }));
    if (filled) pop.set(withSequence(withSpring(1.15, { damping: 6, stiffness: 300 }), withSpring(1, { damping: 10 })));
  }, [filled, reduced, level, pop]);

  const water = useAnimatedStyle(() => ({ height: `${level.get() * 84}%` }));
  const box = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));

  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={!onPress} scaleTo={0.9}>
      <Animated.View
        style={[
          {
            width: 34,
            height: 44,
            borderWidth: 2.5,
            borderTopWidth: 0,
            borderColor: c.water,
            borderBottomLeftRadius: 9,
            borderBottomRightRadius: 9,
            justifyContent: 'flex-end',
            overflow: 'hidden',
            opacity: filled ? 1 : 0.55,
          },
          box,
        ]}>
        <Animated.View style={[{ backgroundColor: c.water, opacity: 0.85 }, water]} />
      </Animated.View>
    </PressableScale>
  );
}
