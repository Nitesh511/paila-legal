import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui';
import { haptics, playSound } from '@/lib/feedback';
import { usePalette } from '@/theme/use-palette';

type Props = {
  min: number;
  max: number;
  /** Value of one tick (1 for cm, 0.1 for kg). */
  step: number;
  value: number;
  onChange: (v: number) => void;
  orientation?: 'horizontal' | 'vertical';
  /** A long labelled tick every N ticks (10 → every 10 cm or every 1 kg at step 0.1). */
  majorEvery?: number;
  /** A medium tick every N ticks (5 → half-way marks). */
  midEvery?: number;
  /** Distance between ticks in px. */
  spacing?: number;
  /** Length of the ruler band (height for horizontal, width for vertical). */
  thickness?: number;
  formatLabel?: (v: number) => string;
  /** Colour of the centre pointer (e.g. red while a pace is unsafe). */
  pointerColor?: string;
  /** Colour the ruler fades into at its ends (the background it sits on). */
  fadeColor?: string;
  accessibilityLabel?: string;
};

const CHUNK = 10; // ticks per list item; the list virtualises chunks
const FEEDBACK_EVERY_MS = 32; // at most ~30 ticks/s of sound + haptic, however fast the fling

/**
 * Snapping ruler (PDF section 8). Native scroll physics with snapToInterval; a tick sound and
 * selection haptic on value changes. Vertical rulers have the largest value at the top.
 *
 * Performance rules (the list must never re-render while scrolling):
 * - the start offset is captured once; it is never passed again as a prop
 * - the list lives in a memoised child whose props do not depend on `value`
 * - scroll position is tracked on the UI thread; JS only hears about whole-tick changes
 */
export function RulerPicker({
  min,
  max,
  step,
  value,
  onChange,
  orientation = 'horizontal',
  majorEvery = 10,
  midEvery = 5,
  spacing = 12,
  thickness = 96,
  formatLabel = defaultLabel,
  pointerColor,
  fadeColor,
  accessibilityLabel,
}: Props) {
  const c = usePalette();
  const vertical = orientation === 'vertical';
  const decimals = step < 1 ? Math.max(0, Math.ceil(-Math.log10(step))) : 0;
  const count = Math.round((max - min) / step) + 1;
  const valueAt = useCallback((i: number) => Number((vertical ? max - i * step : min + i * step).toFixed(decimals)), [vertical, max, min, step, decimals]);
  const indexOf = useCallback(
    (v: number) => Math.min(count - 1, Math.max(0, Math.round((vertical ? max - v : v - min) / step))),
    [count, vertical, max, min, step],
  );

  const [length, setLength] = useState(0); // visible length along the scroll axis
  const [startIndex] = useState(() => indexOf(value)); // captured once – see performance rules
  const listRef = useRef<Animated.FlatList<number>>(null);
  const lastIndex = useSharedValue(startIndex);
  const current = useRef(startIndex); // index the ruler is showing
  const lastFeedback = useRef(0);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const onIndex = useCallback(
    (i: number) => {
      current.current = i;
      const now = Date.now();
      if (now - lastFeedback.current >= FEEDBACK_EVERY_MS) {
        lastFeedback.current = now;
        haptics.tick();
        playSound('tick');
      }
      onChangeRef.current(valueAt(i));
    },
    [valueAt],
  );

  // Value changed from outside (e.g. "Use a safe date"): glide the ruler to it.
  useEffect(() => {
    const i = indexOf(value);
    if (!length || i === current.current) return;
    current.current = i;
    lastIndex.set(i);
    listRef.current?.scrollToOffset({ offset: i * spacing, animated: true });
  }, [value, length, indexOf, spacing, lastIndex]);

  const onLayout = (e: LayoutChangeEvent) => {
    const l = vertical ? e.nativeEvent.layout.height : e.nativeEvent.layout.width;
    if (Math.abs(l - length) > 1) setLength(l);
  };

  const pointer = pointerColor ?? c.primary;
  const fade = fadeColor ?? c.background;
  const fadeId = vertical ? 'rulerFadeV' : 'rulerFadeH';

  return (
    <View
      onLayout={onLayout}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: formatLabel(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const up = e.nativeEvent.actionName === 'increment';
        const i = indexOf(value) + (up !== vertical ? 1 : -1);
        if (i >= 0 && i < count) onIndex(i);
      }}
      style={vertical ? { width: thickness, flex: 1 } : { height: thickness, alignSelf: 'stretch' }}>
      {length > 0 && (
        <RulerList
          listRef={listRef}
          lastIndex={lastIndex}
          onIndex={onIndex}
          count={count}
          startIndex={startIndex}
          length={length}
          spacing={spacing}
          thickness={thickness}
          vertical={vertical}
          valueAt={valueAt}
          step={step}
          majorEvery={majorEvery}
          midEvery={midEvery}
          formatLabel={formatLabel}
          major={c.text}
          minor={c.muted}
        />
      )}

      {/* edge fades */}
      <Svg pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%">
        <Defs>
          <LinearGradient id={fadeId} x1="0" y1="0" x2={vertical ? '0' : '1'} y2={vertical ? '1' : '0'}>
            <Stop offset="0" stopColor={fade} stopOpacity={1} />
            <Stop offset="0.22" stopColor={fade} stopOpacity={0} />
            <Stop offset="0.78" stopColor={fade} stopOpacity={0} />
            <Stop offset="1" stopColor={fade} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${fadeId})`} />
      </Svg>

      {/* centre pointer */}
      <View
        pointerEvents="none"
        style={
          vertical
            ? { position: 'absolute', right: 0, top: length / 2 - 2, height: 4, width: thickness * 0.72, borderRadius: 2, backgroundColor: pointer }
            : { position: 'absolute', top: 0, left: length / 2 - 2, width: 4, height: thickness * 0.72, borderRadius: 2, backgroundColor: pointer }
        }
      />
    </View>
  );
}

function defaultLabel(v: number) {
  return String(v);
}

type ListProps = {
  listRef: React.RefObject<Animated.FlatList<number> | null>;
  lastIndex: SharedValue<number>;
  onIndex: (i: number) => void;
  count: number;
  startIndex: number;
  length: number;
  spacing: number;
  thickness: number;
  vertical: boolean;
  valueAt: (i: number) => number;
  step: number;
  majorEvery: number;
  midEvery: number;
  formatLabel: (v: number) => string;
  major: string;
  minor: string;
};

/** The scrolling part. Memoised: none of its props change while the user scrolls. */
const RulerList = memo(function RulerList({
  listRef,
  lastIndex,
  onIndex,
  count,
  startIndex,
  length,
  spacing,
  thickness,
  vertical,
  valueAt,
  step,
  majorEvery,
  midEvery,
  formatLabel,
  major,
  minor,
}: ListProps) {
  const [chunks] = useState(() => Array.from({ length: Math.ceil(count / CHUNK) }, (_, k) => k));
  const [startOffset] = useState(() => startIndex * spacing);
  const placed = useRef(false);
  const pad = Math.max(0, length / 2 - spacing / 2);

  const onScroll = useAnimatedScrollHandler((e) => {
    const offset = vertical ? e.contentOffset.y : e.contentOffset.x;
    const i = Math.min(count - 1, Math.max(0, Math.round(offset / spacing)));
    if (i !== lastIndex.get()) {
      lastIndex.set(i);
      scheduleOnRN(onIndex, i);
    }
  });

  const renderItem = useCallback(
    ({ item: k }: { item: number }) => (
      <TickChunk
        from={k * CHUNK}
        to={Math.min(count, k * CHUNK + CHUNK)}
        valueAt={valueAt}
        step={step}
        majorEvery={majorEvery}
        midEvery={midEvery}
        spacing={spacing}
        thickness={thickness}
        vertical={vertical}
        formatLabel={formatLabel}
        major={major}
        minor={minor}
      />
    ),
    [count, valueAt, step, majorEvery, midEvery, spacing, thickness, vertical, formatLabel, major, minor],
  );

  return (
    <Animated.FlatList
      ref={listRef}
      data={chunks}
      keyExtractor={String}
      horizontal={!vertical}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      snapToInterval={spacing}
      decelerationRate="fast"
      bounces={false}
      overScrollMode="never"
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentOffset={vertical ? { x: 0, y: startOffset } : { x: startOffset, y: 0 }}
      onContentSizeChange={() => {
        if (placed.current) return;
        placed.current = true;
        listRef.current?.scrollToOffset({ offset: startOffset, animated: false });
      }}
      initialNumToRender={Math.ceil(length / (spacing * CHUNK)) + 4}
      maxToRenderPerBatch={6}
      windowSize={9}
      ListHeaderComponent={<View style={vertical ? { height: pad } : { width: pad }} />}
      ListFooterComponent={<View style={vertical ? { height: pad } : { width: pad }} />}
      renderItem={renderItem}
    />
  );
});

type ChunkProps = {
  from: number;
  to: number;
  valueAt: (i: number) => number;
  step: number;
  majorEvery: number;
  midEvery: number;
  spacing: number;
  thickness: number;
  vertical: boolean;
  formatLabel: (v: number) => string;
  major: string;
  minor: string;
};

const TickChunk = memo(function TickChunk({ from, to, valueAt, step, majorEvery, midEvery, spacing, thickness, vertical, formatLabel, major, minor }: ChunkProps) {
  const ticks = [];
  for (let i = from; i < to; i++) {
    const v = valueAt(i);
    const n = Math.round(v / step);
    const isMajor = n % majorEvery === 0;
    const isMid = !isMajor && n % midEvery === 0;
    const len = thickness * (isMajor ? 0.5 : isMid ? 0.34 : 0.2);
    ticks.push(
      <View
        key={i}
        style={
          vertical
            ? { height: spacing, width: thickness, alignItems: 'flex-end', justifyContent: 'center' }
            : { width: spacing, height: thickness, alignItems: 'center' }
        }>
        <View
          style={
            vertical
              ? { height: isMajor ? 2.5 : 1.5, width: len, backgroundColor: isMajor ? major : minor, borderRadius: 1, opacity: isMajor ? 1 : 0.7 }
              : { width: isMajor ? 2.5 : 1.5, height: len, backgroundColor: isMajor ? major : minor, borderRadius: 1, opacity: isMajor ? 1 : 0.7 }
          }
        />
        {isMajor && (
          <View
            style={
              vertical
                ? { position: 'absolute', right: len + 8, width: 60, alignItems: 'flex-end' }
                : { position: 'absolute', top: len + 6, left: spacing / 2 - 30, width: 60, alignItems: 'center' }
            }>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {formatLabel(v)}
            </Text>
          </View>
        )}
      </View>,
    );
  }
  return <View style={{ flexDirection: vertical ? 'column' : 'row' }}>{ticks}</View>;
});
