import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, Pattern, Polyline, Rect } from 'react-native-svg';

import { usePalette } from '@/theme/use-palette';

type Pt = { lat: number; lng: number };

type Props = {
  points: Pt[];
  height?: number;
  /** Shows the current-position dot. */
  live?: boolean;
  /** List thumbnails: less padding, thinner line, smaller dots. */
  compact?: boolean;
};

const MIN_SPAN_M = 80; // a few metres of route still fills a sensible area
const M_PER_DEG = 111_320;

/** The route as a line, north up, scaled to fit. No tiles: used live, for list thumbnails and as the offline map fallback. */
export function RouteTrace({ points, height = 200, live, compact }: Props) {
  const c = usePalette();
  const [w, setW] = useState(0);
  const pad = compact ? 8 : 18;
  const [lineW, dotR] = compact ? [3, 3.5] : [5, 6];

  let poly = '';
  let first: [number, number] | null = null;
  let last: [number, number] | null = null;
  if (w > 0 && points.length) {
    const lat0 = points[0].lat;
    const k = Math.cos((lat0 * Math.PI) / 180);
    const xs = points.map((p) => p.lng * k * M_PER_DEG);
    const ys = points.map((p) => p.lat * M_PER_DEG);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const spanX = Math.max(maxX - minX, MIN_SPAN_M);
    const spanY = Math.max(maxY - minY, MIN_SPAN_M);
    const scale = Math.min((w - pad * 2) / spanX, (height - pad * 2) / spanY);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const px = (x: number) => w / 2 + (x - cx) * scale;
    const py = (y: number) => height / 2 - (y - cy) * scale;
    poly = xs.map((x, i) => `${px(x).toFixed(1)},${py(ys[i]).toFixed(1)}`).join(' ');
    first = [px(xs[0]), py(ys[0])];
    last = [px(xs[xs.length - 1]), py(ys[ys.length - 1])];
  }

  return (
    <View style={{ height, borderRadius: compact ? 12 : 16, overflow: 'hidden' }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <Pattern id="grid" width={24} height={24} patternUnits="userSpaceOnUse">
              <Line x1={0} y1={0} x2={24} y2={0} stroke={c.border} strokeWidth={1} />
              <Line x1={0} y1={0} x2={0} y2={24} stroke={c.border} strokeWidth={1} />
            </Pattern>
          </Defs>
          <Rect x={0} y={0} width={w} height={height} fill={c.surface2} />
          <Rect x={0} y={0} width={w} height={height} fill="url(#grid)" opacity={0.6} />
          {points.length > 1 && (
            <>
              <Polyline points={poly} stroke={c.surface} strokeWidth={lineW + 4} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              <Polyline points={poly} stroke={c.energy} strokeWidth={lineW} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            </>
          )}
          {first && <Circle cx={first[0]} cy={first[1]} r={dotR} fill={c.success} stroke={c.surface} strokeWidth={compact ? 1.5 : 2.5} />}
          {last && points.length > 1 && (
            <>
              {live && <Circle cx={last[0]} cy={last[1]} r={14} fill={c.water} opacity={0.2} />}
              <Circle cx={last[0]} cy={last[1]} r={dotR + 1} fill={live ? c.water : c.danger} stroke={c.surface} strokeWidth={compact ? 1.5 : 2.5} />
            </>
          )}
        </Svg>
      )}
    </View>
  );
}
