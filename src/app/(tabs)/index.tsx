import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { Avatar } from '@/components/avatar/avatar';
import { Confetti } from '@/components/effects/confetti';
import { PressableScale, Screen, Text } from '@/components/ui';
import { AddFoodSheet } from '@/features/home/add-food-sheet';
import { CalorieCard } from '@/features/home/calorie-card';
import { claimCelebration, type GoalKind } from '@/features/home/celebrate';
import { LogWeightSheet } from '@/features/home/log-weight-sheet';
import { refreshSteps } from '@/features/health/step-sync';
import { StepCard } from '@/features/home/step-card';
import { StepSourceRow } from '@/features/home/step-source-row';
import { WalkCard } from '@/features/home/walk-card';
import { WaterCard } from '@/features/home/water-card';
import { WeightCard } from '@/features/home/weight-card';
import {
  addCalories,
  addWater,
  addWeight,
  deleteLog,
  getActiveGoal,
  getDaySummary,
  getProfile,
  lastActivity,
  logsForDay,
  recentWeights,
  useDbVersion,
} from '@/lib/db';
import { haptics, playSound } from '@/lib/feedback';
import { useToday } from '@/lib/use-today';

function greeting(hour: number) {
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Home dashboard (PDF section 8). Everything is read from SQLite, so it works offline. */
export default function HomeScreen() {
  'use no memo'; // reads SQLite during render: the compiler must not cache those reads (see useDbVersion)
  const reduced = useReducedMotion();
  useDbVersion(); // re-render after any write
  const today = useToday();
  const [hour] = useState(() => new Date().getHours());
  const [sheet, setSheet] = useState<'food' | 'weight' | null>(null);
  const [confetti, setConfetti] = useState(0);
  const [pulling, setPulling] = useState(false); // >0 shows a burst; the number re-keys it

  const profile = getProfile();
  const goal = getActiveGoal();
  const s = getDaySummary(today);
  const weights = recentWeights(14).map((w) => w.weightKg);
  const latestKg = weights.at(-1) ?? goal?.startWeightKg ?? 70;

  const stepGoal = goal?.dailySteps ?? 8000;
  const waterGoal = goal?.dailyWaterMl ?? 2000;
  const kcalGoal = goal?.dailyKcal ?? 2000;

  const celebrate = useCallback(
    (kind: GoalKind) => {
      if (!claimCelebration(kind, today)) return;
      haptics.success();
      playSound('success');
      setConfetti((n) => n + 1);
    },
    [today],
  );

  // Steps can reach the goal in the background (Step 9 reads them from the phone).
  // A short wait lets the ring finish filling before the confetti.
  useEffect(() => {
    if (s.steps < stepGoal) return;
    const t = setTimeout(() => celebrate('steps'), 600);
    return () => clearTimeout(t);
  }, [s.steps, stepGoal, celebrate]);

  function drink() {
    addWater(250);
    haptics.press();
    playSound('pop');
    if (s.waterMl + 250 >= waterGoal) celebrate('water');
  }

  function undoWater() {
    const last = logsForDay('water', today)[0];
    if (!last) return;
    deleteLog('water', last.id);
    haptics.tap();
  }

  const enter = (i: number) => (reduced ? undefined : FadeInDown.delay(60 * i).springify().damping(18));

  return (
    <View style={{ flex: 1 }}>
      <Screen
        refreshing={pulling}
        onRefresh={() => {
          setPulling(true);
          refreshSteps(true).finally(() => setPulling(false));
        }}>
        <Animated.View entering={enter(0)} className="flex-row items-center gap-3">
          <View className="flex-1">
            <Text variant="caption" tone="muted">
              {new Date(today + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            </Text>
            <Text variant="h2" numberOfLines={1}>
              {greeting(hour)}, {profile?.username ?? 'friend'}
            </Text>
          </View>
          <PressableScale accessibilityLabel="Profile" onPress={() => router.navigate('/(tabs)/profile')}>
            <Avatar avatarId={profile?.avatarId} photoUri={profile?.avatarUri} size={48} ring={profile?.nameTheme ?? 'classic'} />
          </PressableScale>
        </Animated.View>

        <Animated.View entering={enter(1)}>
          <StepCard steps={s.steps} goal={stepGoal} footer={<StepSourceRow stepsToday={s.steps} />} />
        </Animated.View>
        <Animated.View entering={enter(2)}>
          <WaterCard ml={s.waterMl} goalMl={waterGoal} onAdd={drink} onUndo={undoWater} />
        </Animated.View>
        <Animated.View entering={enter(3)}>
          <CalorieCard eaten={s.kcalIn} burned={s.kcalBurned} target={kcalGoal} onAdd={() => setSheet('food')} />
        </Animated.View>
        <Animated.View entering={enter(4)}>
          <WeightCard weights={weights} startKg={goal?.startWeightKg} targetKg={goal?.targetWeightKg} onLog={() => setSheet('weight')} />
        </Animated.View>
        <Animated.View entering={enter(5)}>
          <WalkCard last={lastActivity()} />
        </Animated.View>
      </Screen>

      <AddFoodSheet
        open={sheet === 'food'}
        onClose={() => setSheet(null)}
        onSave={(kcal, meal) => {
          addCalories(kcal, meal);
          haptics.press();
          playSound('pop');
          setSheet(null);
        }}
      />
      <LogWeightSheet
        key={`w-${latestKg}`}
        open={sheet === 'weight'}
        initialKg={latestKg}
        onClose={() => setSheet(null)}
        onSave={(kg) => {
          addWeight(kg);
          haptics.success();
          playSound('pop');
          setSheet(null);
        }}
      />

      {confetti > 0 && <Confetti key={confetti} onDone={() => setConfetti(0)} />}
    </View>
  );
}
