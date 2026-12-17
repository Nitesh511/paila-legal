import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui';
import { haptics, playSound } from '@/lib/feedback';

type Props = {
  items: number[];
  value: number;
  onChange: (v: number) => void;
  itemHeight?: number;
  /** Odd number of visible rows. */
  visible?: number;
  suffix?: string;
  accessibilityLabel?: string;
};

const FEEDBACK_EVERY_MS = 32;

/**
 * 3D-looking wheel (age). Rows tilt, shrink and fade away from the centre – all on the UI thread.
 * The start offset is captured once and rows are memoised, so scrolling never re-renders the list.
 */
export function WheelPicker({ items, value, onChange, itemHeight = 56, visible = 5, suffix = '', accessibilityLabel }: Props) {
  const height = itemHeight * visible;
  const pad = (height - itemHeight) / 2;
  const [startIndex] = useState(() => Math.max(0, items.indexOf(value)));
  const [startOffset] = useState(() => startIndex * itemHeight);
  const scrollY = useSharedValue(startOffset);
  const lastIndex = useSharedValue(startIndex);
  const ref = useRef<Animated.ScrollView>(null);
  const lastFeedback = useRef(0);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const onIndex = useCallback(
    (i: number) => {
      const now = Date.now();
      if (now - lastFeedback.current >= FEEDBACK_EVERY_MS) {
        lastFeedback.current = now;
        haptics.tick();
        playSound('tick');
      }
      onChangeRef.current(items[i]);
    },
    [items],
  );

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
    const i = Math.min(items.length - 1, Math.max(0, Math.round(e.contentOffset.y / itemHeight)));
    if (i !== lastIndex.get()) {
      lastIndex.set(i);
      scheduleOnRN(onIndex, i);
    }
  });

  const current = Math.max(0, items.indexOf(value));

  return (
    <View
      style={{ height, alignSelf: 'stretch' }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: `${value}${suffix}` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const i = current + (e.nativeEvent.actionName === 'increment' ? 1 : -1);
        if (i < 0 || i >= items.length) return;
        ref.current?.scrollTo({ y: i * itemHeight, animated: true });
      }}>
      {/* selection band */}
      <View
        pointerEvents="none"
        className="absolute left-0 right-0 rounded-[20px] border border-border bg-surface-2"
        style={{ top: pad, height: itemHeight }}
      />
      <WheelList refObj={ref} items={items} itemHeight={itemHeight} pad={pad} startOffset={startOffset} scrollY={scrollY} onScroll={onScroll} />
      {/* unit next to the centre row */}
      {suffix ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: pad, height: itemHeight, right: 24, justifyContent: 'center' }}>
          <Text variant="label" tone="muted">
            {suffix.trim()}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const WheelList = memo(function WheelList({
  refObj,
  items,
  itemHeight,
  pad,
  startOffset,
  scrollY,
  onScroll,
}: {
  refObj: React.RefObject<Animated.ScrollView | null>;
  items: number[];
  itemHeight: number;
  pad: number;
  startOffset: number;
  scrollY: SharedValue<number>;
  onScroll: ReturnType<typeof useAnimatedScrollHandler>;
}) {
  return (
    <Animated.ScrollView
      ref={refObj}
      showsVerticalScrollIndicator={false}
      snapToInterval={itemHeight}
      decelerationRate="fast"
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentOffset={{ x: 0, y: startOffset }}
      contentContainerStyle={{ paddingVertical: pad }}>
      {items.map((v, i) => (
        <WheelRow key={v} index={i} label={String(v)} itemHeight={itemHeight} scrollY={scrollY} />
      ))}
    </Animated.ScrollView>
  );
});

/** One row; its look comes only from the UI-thread scroll position, so it never re-renders. */
const WheelRow = memo(function WheelRow({ index, label, itemHeight, scrollY }: { index: number; label: string; itemHeight: number; scrollY: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const d = (scrollY.get() - index * itemHeight) / itemHeight; // rows from centre
    const a = Math.abs(d);
    return {
      opacity: interpolate(a, [0, 2.5], [1, 0.15], Extrapolation.CLAMP),
      transform: [
        { perspective: 600 },
        { rotateX: `${interpolate(d, [-3, 0, 3], [60, 0, -60], Extrapolation.CLAMP)}deg` },
        { scale: interpolate(a, [0, 1, 2], [1.15, 0.85, 0.72], Extrapolation.CLAMP) },
      ],
    };
  });
  return (
    <Animated.View style={[{ height: itemHeight, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Text variant="h1" tabular>
        {label}
      </Text>
    </Animated.View>
  );
});
