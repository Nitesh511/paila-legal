import { useState } from 'react';
import { Pressable, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

import { Text } from '@/components/ui';
import { calendarWeeks, heatLevel, type StepMap } from '@/features/progress/stats';
import { haptics } from '@/lib/feedback';
import { dayDate } from '@/lib/time';
import { usePalette } from '@/theme/use-palette';

type Props = {
  today: string;
  steps: StepMap;
  goal: number;
  selected: string | null;
  onSelect: (day: string | null) => void;
  /** Most weeks to show; fewer when the screen is narrow. */
  maxWeeks?: number;
};

const LEFT = 18; // weekday letters
const TOP = 16; // month names
const GAP = 3;
const TARGET_CELL = 15;
const OPACITY = [0, 0.25, 0.5, 0.75, 1];

/** Heatmap of daily steps, Monday-first weeks as columns, today in the last one (GitHub-style). */
export function StreakCalendar({ today, steps, goal, selected, onSelect, maxWeeks = 26 }: Props) {
  const c = usePalette();
  const [w, setW] = useState(0);
  const weeksN = Math.max(4, Math.min(maxWeeks, Math.floor((w - LEFT + GAP) / (TARGET_CELL + GAP))));
  const cell = w ? (w - LEFT - GAP * (weeksN - 1)) / weeksN : 0;
  const weeks = calendarWeeks(today, weeksN);
  const height = TOP + 7 * cell + 6 * GAP;

  const colX = (i: number) => LEFT + i * (cell + GAP);
  const rowY = (d: number) => TOP + d * (cell + GAP);

  function press(e: GestureResponderEvent) {
    const { locationX, locationY } = e.nativeEvent;
    const col = Math.floor((locationX - LEFT) / (cell + GAP));
    const row = Math.floor((locationY - TOP) / (cell + GAP));
    const day = weeks[col]?.[row];
    if (!day) return onSelect(null);
    haptics.tick();
    onSelect(day === selected ? null : day);
  }

  return (
    <View style={{ gap: 8 }}>
      <Pressable onPress={press} accessibilityRole="button" accessibilityLabel="Step calendar. Tap a day to see its steps.">
        <View pointerEvents="none" style={{ height: w ? height : 140 }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
          {w > 0 && (
            <Svg width={w} height={height}>
              {weeks.map((week, i) => {
                const first = week[0];
                const prev = weeks[i - 1]?.[0];
                const showMonth = first && (!prev || first.slice(0, 7) !== prev.slice(0, 7)) && i < weeksN - 1;
                return showMonth ? (
                  <SvgText key={`m${i}`} x={colX(i)} y={11} fontSize={10} fontFamily="Inter_500Medium" fill={c.muted}>
                    {dayDate(first).toLocaleDateString(undefined, { month: 'short' })}
                  </SvgText>
                ) : null;
              })}
              {['M', 'W', 'F'].map((l, k) => (
                <SvgText key={l} x={0} y={rowY(k * 2) + cell * 0.75} fontSize={10} fontFamily="Inter_500Medium" fill={c.muted}>
                  {l}
                </SvgText>
              ))}
              {weeks.map((week, i) =>
                week.map((day, d) => {
                  if (!day) return null;
                  const level = heatLevel(steps[day], goal);
                  const isToday = day === today;
                  const isSel = day === selected;
                  return (
                    <Rect
                      key={day}
                      x={colX(i)}
                      y={rowY(d)}
                      width={cell}
                      height={cell}
                      rx={Math.min(4, cell / 4)}
                      fill={level ? c.primary : c.surface2}
                      fillOpacity={level ? OPACITY[level] : 1}
                      stroke={isSel ? c.text : isToday ? c.primaryDeep : 'none'}
                      strokeWidth={isSel || isToday ? 1.5 : 0}
                    />
                  );
                }),
              )}
            </Svg>
          )}
        </View>
      </Pressable>
      <View className="flex-row items-center justify-end gap-1">
        <Text variant="caption" tone="muted" style={{ marginRight: 2 }}>
          Less
        </Text>
        {OPACITY.map((o, i) => (
          <View
            key={i}
            style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: i ? c.primary : c.surface2, opacity: i ? o : 1 }}
          />
        ))}
        <Text variant="caption" tone="muted" style={{ marginLeft: 2 }}>
          Goal
        </Text>
      </View>
    </View>
  );
}
