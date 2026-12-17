import { useEffect, useState } from 'react';
import { Pressable, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { haptics } from '@/lib/feedback';
import { usePalette } from '@/theme/use-palette';

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Pt = { t: number; kg: number };

type Props = {
  /** Logs to draw, oldest first. May include one point before the domain so the line enters from the left. */
  points: Pt[];
  /** Time range shown, epoch ms. */
  domain: [number, number];
  targetKg?: number;
  /** The plan from the onboarding (start → target date), drawn dashed. */
  plan?: [Pt, Pt];
  /** Trend line from the last log to the end of the domain, drawn dashed. */
  trend?: [Pt, Pt];
  selected: number | null;
  onSelect: (i: number | null) => void;
  height?: number;
};

const LEFT = 34; // room for kg labels
const TOP = 10;
const BOTTOM = 18; // room for dates

/** Weight over time with the goal line, the plan and the projected trend (PDF 8, Progress). */
export function WeightChart({ points, domain, targetKg, plan, trend, selected, onSelect, height = 190 }: Props) {
  const c = usePalette();
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const draw = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (!w || reduced) return;
    draw.set(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.cubic) }));
  }, [w, reduced, draw]);

  const [t0, t1] = domain;
  const visible = points.filter((p) => p.t >= t0 && p.t <= t1);
  const kgs = [...visible.map((p) => p.kg), ...(targetKg != null ? [targetKg] : []), ...(trend ? [trend[1].kg] : [])];
  if (!kgs.length && points.length) kgs.push(points[points.length - 1].kg);
  let lo = Math.min(...kgs);
  let hi = Math.max(...kgs);
  const span = Math.max(hi - lo, 2);
  lo = Math.floor(lo - span * 0.12);
  hi = Math.ceil(hi + span * 0.12);

  const plotW = Math.max(0, w - LEFT - 8);
  const plotH = height - TOP - BOTTOM;
  const x = (t: number) => LEFT + ((t - t0) / (t1 - t0 || 1)) * plotW;
  const y = (kg: number) => TOP + (1 - (kg - lo) / (hi - lo || 1)) * plotH;

  const line = points.map((p, i) => `${i ? 'L' : 'M'} ${x(p.t).toFixed(1)} ${y(p.kg).toFixed(1)}`).join(' ');
  let len = 0;
  for (let i = 1; i < points.length; i++) len += Math.hypot(x(points[i].t) - x(points[i - 1].t), y(points[i].kg) - y(points[i - 1].kg));
  len = Math.max(len, 1);
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - draw.get()) }));
  const last = points[points.length - 1];
  const area = points.length > 1 ? `${line} L ${x(last.t)} ${TOP + plotH} L ${x(points[0].t)} ${TOP + plotH} Z` : '';

  const ticks = [lo, (lo + hi) / 2, hi];
  const dateFmt = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  function press(e: GestureResponderEvent) {
    if (!points.length) return;
    const tx = e.nativeEvent.locationX;
    let best = -1;
    let dist = Infinity;
    points.forEach((p, i) => {
      if (p.t < t0) return;
      const d = Math.abs(x(p.t) - tx);
      if (d < dist) [best, dist] = [i, d];
    });
    if (best < 0) return;
    haptics.tick();
    onSelect(best === selected || dist > 40 ? null : best);
  }

  const sel = selected != null ? points[selected] : undefined;

  return (
    <Pressable onPress={press} accessibilityRole="button" accessibilityLabel="Weight chart. Tap a point to see its value.">
      <View pointerEvents="none" style={{ height }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
        {w > 0 && (
          <Svg width={w} height={height}>
            <Defs>
              <ClipPath id="plot">
                <Rect x={LEFT} y={0} width={plotW + 8} height={TOP + plotH} />
              </ClipPath>
              <LinearGradient id="warea" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={c.weight} stopOpacity={0.22} />
                <Stop offset="1" stopColor={c.weight} stopOpacity={0} />
              </LinearGradient>
            </Defs>

            {ticks.map((k) => (
              <G key={k}>
                <Line x1={LEFT} x2={LEFT + plotW} y1={y(k)} y2={y(k)} stroke={c.border} strokeWidth={1} />
                <SvgText x={LEFT - 6} y={y(k) + 4} fontSize={11} fontFamily="Inter_400Regular" fill={c.muted} textAnchor="end">
                  {Number.isInteger(k) ? k : k.toFixed(1)}
                </SvgText>
              </G>
            ))}
            <SvgText x={LEFT} y={height - 3} fontSize={11} fontFamily="Inter_400Regular" fill={c.muted}>
              {dateFmt(t0)}
            </SvgText>
            <SvgText x={LEFT + plotW} y={height - 3} fontSize={11} fontFamily="Inter_400Regular" fill={c.muted} textAnchor="end">
              {dateFmt(t1)}
            </SvgText>

            <G clipPath="url(#plot)">
              {targetKg != null && (
                <>
                  <Line x1={LEFT} x2={LEFT + plotW} y1={y(targetKg)} y2={y(targetKg)} stroke={c.success} strokeWidth={1.5} strokeDasharray="6 5" />
                  <SvgText x={LEFT + plotW} y={y(targetKg) - 5} fontSize={11} fontFamily="Inter_600SemiBold" fill={c.success} textAnchor="end">
                    Goal {targetKg.toFixed(1)}
                  </SvgText>
                </>
              )}
              {plan && <Line x1={x(plan[0].t)} y1={y(plan[0].kg)} x2={x(plan[1].t)} y2={y(plan[1].kg)} stroke={c.muted} strokeWidth={1.5} strokeDasharray="2 5" strokeLinecap="round" />}
              {area ? <Path d={area} fill="url(#warea)" /> : null}
              {points.length > 1 && (
                <AnimatedPath
                  d={line}
                  stroke={c.weight}
                  strokeWidth={3}
                  fill="none"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  strokeDasharray={`${len} ${len}`}
                  animatedProps={lineProps}
                />
              )}
              {trend && <Line x1={x(trend[0].t)} y1={y(trend[0].kg)} x2={x(trend[1].t)} y2={y(trend[1].kg)} stroke={c.weight} strokeWidth={2} strokeDasharray="6 6" opacity={0.7} />}
              {visible.length <= 40 &&
                points.map((p, i) => (p.t >= t0 ? <Circle key={i} cx={x(p.t)} cy={y(p.kg)} r={3} fill={c.surface} stroke={c.weight} strokeWidth={2} /> : null))}
              {last && <Circle cx={x(last.t)} cy={y(last.kg)} r={5.5} fill={c.weight} />}
              {sel && (
                <>
                  <Line x1={x(sel.t)} x2={x(sel.t)} y1={TOP} y2={TOP + plotH} stroke={c.text} strokeWidth={1} opacity={0.35} />
                  <Circle cx={x(sel.t)} cy={y(sel.kg)} r={7} fill={c.weight} stroke={c.surface} strokeWidth={3} />
                </>
              )}
            </G>
          </Svg>
        )}
      </View>
    </Pressable>
  );
}
