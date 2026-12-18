import { View } from 'react-native';

import { Text, type TextTone } from '@/components/ui';
import type { Activity } from '@/lib/db';
import { distanceUnit, fmtDistance, paceUnit, toPace, useUnit } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

import { formatDuration, formatPace } from './geo';

/** One number with its unit and label (live walk + summary). */
export function Stat({ label, value, unit, tone = 'default', big }: { label: string; value: string; unit?: string; tone?: TextTone; big?: boolean }) {
  return (
    <View className="flex-1 gap-0.5">
      <Text variant={big ? 'display' : 'h2'} tone={tone} tabular numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit ? (
          <Text variant="label" tone="muted">
            {' '}
            {unit}
          </Text>
        ) : null}
      </Text>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

/** Distance, time, pace, kcal of a saved walk in one row. */
export function WalkStatsRow({ a }: { a: Pick<Activity, 'distanceM' | 'movingSec' | 'avgPaceSKm' | 'kcal'> }) {
  const u = useUnit();
  return (
    <View className="flex-row gap-3">
      <Stat label={distanceUnit(u)} value={fmtDistance(a.distanceM ?? 0, u)} tone="energy" />
      <Stat label="time" value={formatDuration((a.movingSec ?? 0) * 1000)} />
      <Stat label={`pace ${paceUnit(u)}`} value={formatPace(toPace(a.avgPaceSKm, u))} />
      <Stat label="kcal" value={String(a.kcal ?? 0)} />
    </View>
  );
}

/** Green / amber / red dot for the last GPS accuracy. */
export function GpsSignal({ accuracy }: { accuracy: number | null }) {
  const c = usePalette();
  const [color, label] =
    accuracy == null ? [c.muted, 'Finding GPS…'] : accuracy <= 10 ? [c.success, 'GPS good'] : accuracy <= 25 ? [c.warning, 'GPS fair'] : [c.danger, 'GPS weak'];
  return (
    <View className="flex-row items-center gap-1.5">
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

export const walkDate = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) +
  ' · ' +
  new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** "Morning walk" etc. when the walk has no title of its own. */
export function walkTitle(a: { title?: string | null; startedAt: number }): string {
  if (a.title) return a.title;
  const h = new Date(a.startedAt).getHours();
  if (h >= 5 && h < 12) return 'Morning walk';
  if (h >= 12 && h < 17) return 'Afternoon walk';
  if (h >= 17 && h < 21) return 'Evening walk';
  return 'Night walk';
}
