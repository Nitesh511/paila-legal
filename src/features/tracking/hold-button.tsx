import { StopIcon } from 'phosphor-react-native';
import { Pressable, View } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui';
import { haptics } from '@/lib/feedback';
import { usePalette } from '@/theme/use-palette';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = 84;
const STROKE = 6;
const R = (SIZE - STROKE) / 2;
const LEN = 2 * Math.PI * R;
const HOLD_MS = 900;

/** Stop needs a press-and-hold, so a pocket tap never ends a walk (PDF 8, Activity). */
export function HoldToStop({ onDone, label = 'Hold to stop' }: { onDone: () => void; label?: string }) {
  const c = usePalette();
  const p = useSharedValue(0);
  const ring = useAnimatedProps(() => ({ strokeDashoffset: LEN * (1 - p.get()) }));

  function finish() {
    haptics.success();
    onDone();
  }

  return (
    <View className="items-center gap-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Stop walk"
        accessibilityHint="Press and hold to stop"
        onPressIn={() => {
          haptics.tap();
          p.set(
            withTiming(1, { duration: HOLD_MS * (1 - p.get()), easing: Easing.linear }, (done) => {
              if (done) scheduleOnRN(finish);
            }),
          );
        }}
        onPressOut={() => {
          cancelAnimation(p);
          p.set(withTiming(0, { duration: 200 }));
        }}
        // screen readers cannot hold: a double-tap activates directly
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && finish()}
        accessibilityActions={[{ name: 'activate' }]}>
        <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={SIZE} height={SIZE} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={c.border} strokeWidth={STROKE} fill={c.surface} />
            <AnimatedCircle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              stroke={c.danger}
              strokeWidth={STROKE}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${LEN} ${LEN}`}
              animatedProps={ring}
            />
          </Svg>
          <StopIcon color={c.danger} size={32} weight="fill" />
        </View>
      </Pressable>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}
