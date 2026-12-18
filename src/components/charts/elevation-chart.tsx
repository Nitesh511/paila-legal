import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { distanceUnit, elevationUnit, toDistance, toElevation, type Units } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

/** Altitude along the walk: [distance m, altitude m] pairs from `elevationProfile()`. */
export function ElevationChart({ data: metric, height = 110, units = 'metric' }: { data: [number, number][]; height?: number; units?: Units }) {
  const c = usePalette();
  const data = metric.map(([d, a]) => [d, toElevation(a, units)] as [number, number]);
  const [w, setW] = useState(0);
  const left = 30;
  const top = 8;
  const bottom = 16;
  const alts = data.map((d) => d[1]);
  let lo = Math.min(...alts);
  let hi = Math.max(...alts);
  if (hi - lo < 10) {
    const mid = (hi + lo) / 2; // keep flat walks looking flat
    lo = mid - 5;
    hi = mid + 5;
  }
  const maxD = data[data.length - 1][0] || 1;
  const x = (d: number) => left + (d / maxD) * (w - left);
  const y = (a: number) => top + (1 - (a - lo) / (hi - lo)) * (height - top - bottom);
  const line = data.map(([d, a], i) => `${i ? 'L' : 'M'} ${x(d).toFixed(1)} ${y(a).toFixed(1)}`).join(' ');
  const area = `${line} L ${x(maxD)} ${height - bottom} L ${x(0)} ${height - bottom} Z`;
  const label = { fontSize: 10, fontFamily: 'Inter_400Regular', fill: c.muted };
  return (
    <View style={{ height }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id="elev" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.primary} stopOpacity={0.35} />
              <Stop offset="1" stopColor={c.primary} stopOpacity={0.02} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill="url(#elev)" />
          <Path d={line} stroke={c.primary} strokeWidth={2} fill="none" strokeLinejoin="round" />
          <SvgText x={left - 4} y={y(hi) + 4} textAnchor="end" {...label}>
            {Math.round(hi)} {elevationUnit(units)}
          </SvgText>
          <SvgText x={left - 4} y={y(lo) + 4} textAnchor="end" {...label}>
            {Math.round(lo)}
          </SvgText>
          <SvgText x={left} y={height - 3} {...label}>
            0
          </SvgText>
          <SvgText x={w} y={height - 3} textAnchor="end" {...label}>
            {toDistance(maxD, units).toFixed(1)} {distanceUnit(units)}
          </SvgText>
        </Svg>
      )}
    </View>
  );
}
