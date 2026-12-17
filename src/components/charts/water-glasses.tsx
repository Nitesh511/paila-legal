import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { usePalette } from '@/theme/use-palette';

/** Row of glasses that fill one after another (plan reveal, PDF 8). */
export function WaterGlasses({ count, delay = 0, size = 22 }: { count: number; delay?: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {Array.from({ length: count }, (_, i) => (
        <Glass key={i} delay={delay + i * 90} size={size} />
      ))}
    </View>
  );
}

function Glass({ delay, size }: { delay: number; size: number }) {
  const c = usePalette();
  const reduced = useReducedMotion();
  const fill = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!reduced) fill.set(withDelay(delay, withTiming(1, { duration: 420 })));
  }, [delay, reduced, fill]);
  const water = useAnimatedStyle(() => ({ height: `${fill.get() * 82}%` }));
  return (
    <View
      style={{
        width: size,
        height: size * 1.35,
        borderWidth: 2,
        borderTopWidth: 0,
        borderColor: c.water,
        borderBottomLeftRadius: 6,
        borderBottomRightRadius: 6,
        justifyContent: 'flex-end',
        overflow: 'hidden',
      }}>
      <Animated.View style={[{ backgroundColor: c.water, opacity: 0.85 }, water]} />
    </View>
  );
}
