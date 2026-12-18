import { router } from 'expo-router';
import { CaretRightIcon, PersonSimpleWalkIcon } from 'phosphor-react-native';
import { SectionList, View } from 'react-native';

import { RouteTrace } from '@/components/charts/route-trace';
import { Button, PressableScale, Screen, Text } from '@/components/ui';
import { decodePolyline, formatDuration, formatPace } from '@/features/tracking/geo';
import { walkDate, walkTitle } from '@/features/tracking/parts';
import { listActivities, useDbVersion, type Activity } from '@/lib/db';
import { distanceUnit, fmtDistance, paceUnit, toDistance, toPace, useUnit } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

type Section = { key: string; title: string; meters: number; count: number; data: Activity[] };

function byMonth(walks: Activity[]): Section[] {
  const out: Section[] = [];
  for (const a of walks) {
    const d = new Date(a.startedAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    let s = out[out.length - 1];
    if (!s || s.key !== key) {
      s = { key, title: d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), meters: 0, count: 0, data: [] };
      out.push(s);
    }
    s.data.push(a);
    s.count++;
    s.meters += a.distanceM ?? 0;
  }
  return out;
}

/** History tab (PDF 8): every saved walk, newest first, grouped by month, with a route thumbnail. */
export default function HistoryScreen() {
  'use no memo'; // reads SQLite during render (see useDbVersion)
  useDbVersion();
  const c = usePalette();
  const u = useUnit();
  const walks = listActivities(1000);
  const sections = byMonth(walks);
  const totalKm = walks.reduce((s, a) => s + (a.distanceM ?? 0), 0);

  return (
    <Screen scroll={false}>
      <SectionList
        sections={sections}
        keyExtractor={(a) => a.id}
        contentContainerClassName="pb-10 gap-3"
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <View className="pb-2">
            <Text variant="h1">History</Text>
            <Text tone="muted" tabular>
              {walks.length ? `${walks.length} ${walks.length === 1 ? 'walk' : 'walks'} · ${fmtDistance(totalKm, u)} ${distanceUnit(u)} in total` : 'Your walks will show here.'}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View className="items-center gap-4 pt-16">
            <View className="h-20 w-20 items-center justify-center rounded-full bg-surface-2">
              <PersonSimpleWalkIcon color={c.energy} size={40} weight="duotone" />
            </View>
            <Text variant="h3">No walks yet</Text>
            <Text tone="muted" className="text-center">
              Record a walk on the Activity tab and it will appear here with its route.
            </Text>
            <Button label="Start a walk" variant="energy" onPress={() => router.navigate('/(tabs)/activity')} />
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View className="flex-row items-baseline justify-between pt-3">
            <Text variant="overline" tone="primary">
              {section.title}
            </Text>
            <Text variant="caption" tone="muted" tabular>
              {section.count} {section.count === 1 ? 'walk' : 'walks'} · {toDistance(section.meters, u).toFixed(1)} {distanceUnit(u)}
            </Text>
          </View>
        )}
        renderItem={({ item }) => <WalkRow a={item} />}
      />
    </Screen>
  );
}

function WalkRow({ a }: { a: Activity }) {
  const c = usePalette();
  const u = useUnit();
  const route = a.polyline ? decodePolyline(a.polyline) : [];
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`${walkTitle(a)}, ${fmtDistance(a.distanceM ?? 0, u)} ${u === 'imperial' ? 'miles' : 'kilometres'}`} onPress={() => router.push(`/history/${a.id}`)}>
      <View className="flex-row items-center gap-3 rounded-[20px] border border-border bg-surface p-3">
        <View style={{ width: 76 }}>
          <RouteTrace points={route} height={76} compact />
        </View>
        <View className="flex-1 gap-0.5">
          <Text variant="bodyStrong" numberOfLines={1}>
            {walkTitle(a)}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {walkDate(a.startedAt)}
          </Text>
          <Text variant="label" tabular>
            <Text variant="label" tone="energy">
              {fmtDistance(a.distanceM ?? 0, u)} {distanceUnit(u)}
            </Text>
            {'  ·  '}
            {formatDuration((a.movingSec ?? 0) * 1000)}
            {'  ·  '}
            {formatPace(toPace(a.avgPaceSKm, u))} {paceUnit(u)}
          </Text>
        </View>
        <CaretRightIcon color={c.muted} size={18} />
      </View>
    </PressableScale>
  );
}
