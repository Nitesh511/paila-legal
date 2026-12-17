import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn, ZoomOut, useReducedMotion } from 'react-native-reanimated';

import { Text } from '@/components/ui';
import { haptics, playSound } from '@/lib/feedback';
import { usePalette } from '@/theme/use-palette';

const STEPS = ['3', '2', '1', 'Go!'];

/** Full-screen 3-2-1-Go before a walk starts, a tick and a tap on each number. */
export function Countdown({ onDone }: { onDone: () => void }) {
  const c = usePalette();
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);

  useEffect(() => {
    const last = i === STEPS.length - 1;
    if (last) {
      haptics.success();
      playSound('whoosh');
    } else {
      haptics.press();
      playSound('tick');
    }
    const t = setTimeout(() => (last ? onDone() : setI(i + 1)), last ? 500 : 800);
    return () => clearTimeout(t);
  }, [i, onDone]);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', zIndex: 10 }]}>
      <Animated.View key={i} entering={reduced ? undefined : ZoomIn.springify().damping(12)} exiting={reduced ? undefined : ZoomOut.duration(150)}>
        <Text variant="statHero" tone={i === STEPS.length - 1 ? 'energy' : 'default'} style={{ fontSize: 120, lineHeight: 132 }}>
          {STEPS[i]}
        </Text>
      </Animated.View>
      <Text variant="label" tone="muted">
        Get ready…
      </Text>
    </View>
  );
}
