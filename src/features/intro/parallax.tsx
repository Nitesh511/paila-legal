import { useEffect, type ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

/**
 * Page progress for a horizontal pager: -1 = page is one screen to the right,
 * 0 = page fully on screen, 1 = page one screen to the left.
 */
export function pageProgress(scrollX: number, index: number, width: number) {
  'worklet';
  return (scrollX - index * width) / width;
}

type LayerProps = {
  scrollX: SharedValue<number>;
  index: number;
  width: number;
  /** Extra horizontal travel relative to the page: 0 moves with the page, higher = more depth. */
  speed: number;
  style?: ViewStyle;
  children: ReactNode;
};

/** A layer that slides a little more (or less) than its page, for depth while swiping. */
export function ParallaxLayer({ scrollX, index, width, speed, style, children }: LayerProps) {
  const reduced = useReducedMotion();
  const animated = useAnimatedStyle(() => {
    const p = pageProgress(scrollX.get(), index, width);
    if (reduced) return { opacity: interpolate(Math.abs(p), [0, 0.7], [1, 0], Extrapolation.CLAMP) };
    return {
      transform: [{ translateX: -p * width * speed }, { scale: interpolate(Math.abs(p), [0, 1], [1, 0.85], Extrapolation.CLAMP) }],
      opacity: interpolate(Math.abs(p), [0, 0.9], [1, 0], Extrapolation.CLAMP),
    };
  });
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** Gentle up-and-down float that loops forever (off with Reduce Motion). */
export function Float({ children, amplitude = 6, duration = 2200, delay = 0, style }: {
  children: ReactNode;
  amplitude?: number;
  duration?: number;
  delay?: number;
  style?: ViewStyle;
}) {
  const reduced = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    const ease = Easing.inOut(Easing.sin);
    y.set(
      withDelay(
        delay,
        withRepeat(withSequence(withTiming(-amplitude, { duration: duration / 2, easing: ease }), withTiming(amplitude, { duration: duration / 2, easing: ease })), -1, true),
      ),
    );
  }, [reduced, amplitude, duration, delay, y]);
  const animated = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** Repeating soft pulse (heartbeat, flame flicker). */
export function Pulse({ children, to = 1.08, duration = 1100, style }: { children: ReactNode; to?: number; duration?: number; style?: ViewStyle }) {
  const reduced = useReducedMotion();
  const s = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    s.set(withRepeat(withSequence(withTiming(to, { duration: duration * 0.35, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: duration * 0.65, easing: Easing.inOut(Easing.quad) })), -1));
  }, [reduced, to, duration, s]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
