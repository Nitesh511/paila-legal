import { router, useLocalSearchParams } from 'expo-router';
import { CaretLeftIcon, MountainsIcon, TrashIcon } from 'phosphor-react-native';
import { Alert, View } from 'react-native';

import { ElevationChart } from '@/components/charts/elevation-chart';
import { WalkMap } from '@/components/map/walk-map';
import { Button, Card, PressableScale, Screen, Text } from '@/components/ui';
import { decodePolyline, elevationProfile, formatDuration, formatPace, splits } from '@/features/tracking/geo';
import { Stat, walkDate, walkTitle } from '@/features/tracking/parts';
import { deleteActivity, getActivity, getActivityPoints, useDbVersion } from '@/lib/db';
import { haptics } from '@/lib/feedback';
import { distanceUnit, elevationUnit, fmtDistance, paceUnit, splitLengthM, toElevation, toPace, useUnit } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/history');
}

/** One walk: map, stats, per-km splits, elevation (PDF 8, History / detail). The 3D replay is phase 2. */
export default function WalkDetailScreen() {
  'use no memo'; // reads SQLite during render (see useDbVersion)
  useDbVersion();
  const c = usePalette();
  const u = useUnit();
  const { id } = useLocalSearchParams<{ id: string }>();
  const a = id ? getActivity(id) : undefined;

  const header = (
    <View className="flex-row items-center gap-3">
      <PressableScale accessibilityRole="button" accessibilityLabel="Back" onPress={goBack}>
        <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-2">
          <CaretLeftIcon color={c.text} size={20} />
        </View>
      </PressableScale>
      <View className="flex-1">
        <Text variant="h2" numberOfLines={1}>
          {a ? walkTitle(a) : 'Walk'}
        </Text>
        {a && (
          <Text variant="caption" tone="muted">
            {walkDate(a.startedAt)}
          </Text>
        )}
      </View>
    </View>
  );

  if (!a) {
    return (
      <Screen>
        {header}
        <Text tone="muted">This walk was deleted or could not be found.</Text>
      </Screen>
    );
  }

  const points = getActivityPoints(a.id);
  const route = a.polyline ? decodePolyline(a.polyline) : points;
  const kmSplits = splits(points, splitLengthM(u));
  const fastest = kmSplits.filter((s) => s.km === 1).reduce((m, s) => Math.min(m, s.sec), Infinity);
  const slowest = Math.max(...kmSplits.map((s) => s.sec / s.km), 1);
  const profile = elevationProfile(points);

  function remove() {
    Alert.alert('Delete this walk?', 'It will be removed from your history and stats.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteActivity(a!.id);
          haptics.warning();
          goBack();
        },
      },
    ]);
  }

  return (
    <Screen>
      {header}
      <WalkMap points={route} height={300} />

      <Card className="gap-4">
        <View className="flex-row gap-3">
          <Stat label="Distance" value={fmtDistance(a.distanceM ?? 0, u)} unit={distanceUnit(u)} tone="energy" big />
          <Stat label="Time" value={formatDuration((a.movingSec ?? 0) * 1000)} big />
        </View>
        <View className="flex-row gap-3">
          <Stat label={`Pace ${paceUnit(u)}`} value={formatPace(toPace(a.avgPaceSKm, u))} />
          <Stat label="Steps" value={a.steps ? a.steps.toLocaleString() : '–'} tone="primary" />
          <Stat label="kcal" value={String(a.kcal ?? 0)} />
        </View>
      </Card>

      {kmSplits.length > 0 && (
        <Card className="gap-3">
          <Text variant="label" tone="muted">
            Splits
          </Text>
          {kmSplits.map((s) => {
            const pace = s.sec / s.km;
            const best = s.km === 1 && s.sec === fastest && kmSplits.length > 1;
            return (
              <View key={s.index} className="flex-row items-center gap-3">
                <Text variant="label" tone="muted" tabular style={{ width: 64 }}>
                  {s.km === 1 ? `${s.index} ${distanceUnit(u)}` : `${s.km.toFixed(2)} ${distanceUnit(u)}`}
                </Text>
                <View className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <View style={{ width: `${Math.max(8, (pace / slowest) * 100)}%`, height: '100%', borderRadius: 999, backgroundColor: best ? c.success : c.energy }} />
                </View>
                <Text variant="label" tone={best ? 'success' : 'default'} tabular style={{ width: 56, textAlign: 'right' }}>
                  {formatPace(pace)}
                </Text>
              </View>
            );
          })}
          <Text variant="caption" tone="muted">
            Pace per {u === 'imperial' ? 'mile' : 'kilometre'}{kmSplits.length > 1 ? `; your fastest ${distanceUnit(u)} is green` : ''}.
          </Text>
        </Card>
      )}

      {profile && (
        <Card className="gap-3">
          <View className="flex-row items-center gap-2">
            <MountainsIcon color={c.primary} size={20} weight="duotone" />
            <Text variant="label" tone="muted" className="flex-1">
              Elevation
            </Text>
            {(a.elevGainM ?? 0) > 0 && (
              <Text variant="caption" tone="muted" tabular>
                Climbed {Math.round(toElevation(a.elevGainM!, u))} {elevationUnit(u)}
              </Text>
            )}
          </View>
          <ElevationChart data={profile} units={u} />
        </Card>
      )}

      <Button label="Delete walk" variant="ghost" icon={<TrashIcon color={c.danger} size={18} />} onPress={remove} fullWidth />
    </Screen>
  );
}
