import { router } from 'expo-router';
import { PersonSimpleWalkIcon } from 'phosphor-react-native';
import { View } from 'react-native';

import { RouteTrace } from '@/components/charts/route-trace';
import { Button, Card, Text } from '@/components/ui';
import { decodePolyline, formatDuration, formatKm } from '@/features/tracking/geo';
import { WalkStatsRow, walkDate } from '@/features/tracking/parts';
import { useWalk } from '@/features/tracking/walk';
import type { Activity } from '@/lib/db';
import { usePalette } from '@/theme/use-palette';

const openActivity = () => router.navigate('/(tabs)/activity');

/** Walk in progress, or the last walk with its route, or a nudge to start one. */
export function WalkCard({ last }: { last?: Activity }) {
  const c = usePalette();
  const status = useWalk((s) => s.status);
  const activeMs = useWalk((s) => s.activeMs);
  const distanceM = useWalk((s) => s.track.distanceM);

  if (status !== 'idle') {
    return (
      <Card className="flex-row items-center gap-4">
        <View className="h-14 w-14 items-center justify-center rounded-full bg-energy">
          <PersonSimpleWalkIcon color="#FFFFFF" size={28} weight="duotone" />
        </View>
        <View className="flex-1">
          <Text variant="bodyStrong">{status === 'stopped' ? 'Walk finished, not saved yet' : status === 'paused' ? 'Walk paused' : 'Walk in progress'}</Text>
          <Text variant="caption" tone="muted" tabular>
            {formatDuration(activeMs)} · {formatKm(distanceM)} km
          </Text>
        </View>
        <Button label="Open" size="sm" variant="energy" onPress={openActivity} />
      </Card>
    );
  }

  if (!last) {
    return (
      <Card className="flex-row items-center gap-4">
        <View className="h-14 w-14 items-center justify-center rounded-full bg-surface-2">
          <PersonSimpleWalkIcon color={c.energy} size={28} weight="duotone" />
        </View>
        <View className="flex-1">
          <Text variant="bodyStrong">No walks yet</Text>
          <Text variant="caption" tone="muted">
            Track your first walk with GPS
          </Text>
        </View>
        <Button label="Start" size="sm" variant="energy" onPress={openActivity} />
      </Card>
    );
  }

  const route = last.polyline ? decodePolyline(last.polyline) : [];
  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-2">
        <PersonSimpleWalkIcon color={c.energy} size={24} weight="duotone" />
        <View className="flex-1">
          <Text variant="label" tone="muted">
            Last walk
          </Text>
          <Text variant="caption" tone="muted">
            {walkDate(last.startedAt)}
          </Text>
        </View>
        <Button label="New walk" size="sm" variant="energy" onPress={openActivity} />
      </View>
      {route.length > 1 && <RouteTrace points={route} height={110} />}
      <WalkStatsRow a={last} />
    </Card>
  );
}
