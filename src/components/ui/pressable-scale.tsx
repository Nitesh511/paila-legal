import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { motion } from '@/theme/tokens';

type Props = Omit<PressableProps, 'children' | 'style'> & {
  children: ReactNode;
  /** How far to shrink while pressed. */
  scaleTo?: number;
  style?: ViewStyle;
};

/** Pressable that springs down a little while held. Skips the motion when Reduce Motion is on. */
export function PressableScale({ children, scaleTo = 0.96, style, onPressIn, onPressOut, ...rest }: Props) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Pressable
      {...rest}
      onPressIn={(e) => {
        if (!reduced) scale.set(withSpring(scaleTo, motion.spring));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduced) scale.set(withSpring(1, motion.spring));
        onPressOut?.(e);
      }}>
      <Animated.View style={[animated, style]}>{children}</Animated.View>
    </Pressable>
  );
}
