import { router } from 'expo-router';
import { XIcon } from 'phosphor-react-native';
import { Alert, View } from 'react-native';

import { Button, Card, PressableScale, Screen, Text } from '@/components/ui';
import {
  addCalories,
  addWater,
  addWeight,
  countUnsynced,
  deleteLog,
  getActiveGoal,
  getDaySummary,
  getProfile,
  logsForDay,
  saveGoal,
  stepsBetween,
  upsertDailySteps,
  useDbVersion,
  wipeLocalData,
} from '@/lib/db';
import { discardWalk } from '@/features/tracking/walk';
import { haptics, playSound } from '@/lib/feedback';
import { addDays, dayKey, dayRange } from '@/lib/time';
import { usePalette } from '@/theme/use-palette';

/** Step 3 check: write to the local database and watch it update. Reachable from Profile. */
export default function DevDbScreen() {
  'use no memo'; // reads SQLite during render: the compiler must not cache those reads (see useDbVersion)
  const c = usePalette();
  useDbVersion(); // re-render on every database change
  const today = dayKey();
  const profile = getProfile();
  const goal = getActiveGoal();
  const s = getDaySummary(today);
  const water = logsForDay('water', today);
  const unsynced = countUnsynced();
  const unsyncedTotal = Object.values(unsynced).reduce((a, b) => a + b, 0);

  const pop = () => (haptics.tap(), playSound('pop'));

  return (
    <Screen>
      <View className="flex-row items-center justify-between">
        <Text variant="h1">Local database</Text>
        <PressableScale accessibilityLabel="Close" onPress={() => router.back()}>
          <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-2">
            <XIcon color={c.text} size={20} />
          </View>
        </PressableScale>
      </View>
      <Text tone="muted">Everything here is saved in SQLite on this phone. Close the app completely and open it again: it is all still here.</Text>

      <Card className="gap-1">
        <Text variant="overline" tone="primary">
          Profile
        </Text>
        <Text variant="h3">{profile?.username ?? 'No profile yet'}</Text>
        <Text variant="caption" tone="muted">
          {profile ? `id ${profile.id.slice(0, 8)}… · ${profile.timezone ?? ''}` : 'Created on the "Meet your player" screen'}
        </Text>
      </Card>

      <Card className="gap-3">
        <Text variant="overline" tone="primary">
          Today · {today}
        </Text>
        <View className="flex-row flex-wrap gap-y-3">
          <Stat label="Steps" value={s.steps.toLocaleString()} tone="primary" />
          <Stat label="Water" value={`${s.waterMl} ml`} tone="water" />
          <Stat label="Eaten" value={`${s.kcalIn} kcal`} tone="energy" />
          <Stat label="Weight" value={s.latestWeightKg ? `${s.latestWeightKg} kg` : '–'} tone="weight" />
        </View>
      </Card>

      <Card className="gap-3">
        <Text variant="overline" tone="primary">
          Write test data
        </Text>
        <View className="flex-row flex-wrap gap-2">
          <Button label="+250 ml water" size="sm" variant="secondary" onPress={() => (addWater(250), pop())} />
          <Button
            label="Undo water"
            size="sm"
            variant="secondary"
            disabled={water.length === 0}
            onPress={() => water[0] && (deleteLog('water', water[0].id), pop())}
          />
          <Button label="+350 kcal" size="sm" variant="secondary" onPress={() => (addCalories(350, 'lunch'), pop())} />
          <Button
            label="Log weight"
            size="sm"
            variant="secondary"
            onPress={() => (addWeight(Math.round((70 + Math.random() * 10) * 10) / 10), pop())}
          />
          <Button
            label="+1,000 steps"
            size="sm"
            variant="secondary"
            onPress={() => (upsertDailySteps(today, s.steps + 1000, 'app'), pop())}
          />
          <Button label="Fill 90 days (Progress)" size="sm" variant="secondary" onPress={() => (fillHistory(today), pop())} />
          <Button
            label="Save test plan"
            size="sm"
            variant="secondary"
            onPress={() => {
              saveGoal({
                startWeightKg: 80,
                targetWeightKg: 72,
                targetDate: dayKey(Date.now() + 16 * 7 * 864e5),
                weeklyRateKg: 0.5,
                dailyKcal: 1900,
                dailyWaterMl: 2800,
                dailySteps: 8000,
              });
              pop();
            }}
          />
        </View>
        {goal ? (
          <Text variant="caption" tone="muted">
            Active plan: {goal.startWeightKg} → {goal.targetWeightKg} kg by {goal.targetDate} · {goal.dailyKcal} kcal/day
          </Text>
        ) : null}
      </Card>

      <Card className="gap-2">
        <Text variant="overline" tone="primary">
          Not synced yet · {unsyncedTotal}
        </Text>
        <Text variant="caption" tone="muted">
          {Object.entries(unsynced)
            .filter(([, n]) => n > 0)
            .map(([t, n]) => `${t}: ${n}`)
            .join(' · ') || 'Nothing to sync'}
        </Text>
        <Text variant="caption" tone="muted">
          These rows will be sent to Supabase when the Sync button exists (Step 15).
        </Text>
      </Card>

      <Button
        label="Delete all local data"
        variant="danger"
        fullWidth
        onPress={() =>
          Alert.alert('Delete everything?', 'This removes your profile and all logs from this phone.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => {
                discardWalk(); // a walk being recorded lives in the native recorder, not SQLite
                wipeLocalData();
                haptics.warning();
                router.dismissAll();
                router.replace('/');
              },
            },
          ])
        }
      />
    </Screen>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: 'primary' | 'water' | 'energy' | 'weight' }) {
  return (
    <View className="w-1/2">
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="h2" tone={tone} tabular>
        {value}
      </Text>
    </View>
  );
}

/** Sample history for the Progress charts: steps for the last 90 days (only days without a row) and a weight every 3 days. */
function fillHistory(today: string) {
  const have = stepsBetween(addDays(today, -90), today);
  const startKg = getActiveGoal()?.startWeightKg ?? 80;
  for (let i = 90; i >= 1; i--) {
    const day = addDays(today, -i);
    if (!(day in have)) upsertDailySteps(day, Math.round(3000 + Math.random() * 9000), 'app');
    if (i % 3 === 0) {
      const kg = startKg + 1.5 - (90 - i) * 0.035 + (Math.random() - 0.5) * 0.8;
      addWeight(Math.round(kg * 10) / 10, dayRange(day)[0] + 8 * 3600_000);
    }
  }
}
