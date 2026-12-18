import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { Screen, Text } from '@/components/ui';
import { BadgesCard } from '@/features/badges/badge-views';
import { refreshSteps } from '@/features/health/step-sync';
import { StepsCard, StreakCard, SummaryTiles, WeightProgressCard } from '@/features/progress/cards';
import { lastDays, streaks } from '@/features/progress/stats';
import { getActiveGoal, listAchievements, stepsBetween, useDbVersion, weightsSince } from '@/lib/db';
import { dayRange } from '@/lib/time';
import { useToday } from '@/lib/use-today';

/** Progress tab (PDF 8): weight trend vs plan, step bars, streak calendar. All from SQLite, offline. */
export default function ProgressScreen() {
  'use no memo'; // reads SQLite during render: the compiler must not cache those reads (see useDbVersion)
  const reduced = useReducedMotion();
  useDbVersion();
  const today = useToday();
  const [pulling, setPulling] = useState(false);

  const goal = getActiveGoal();
  const stepGoal = goal?.dailySteps ?? 8000;
  const steps = stepsBetween('0000-01-01', today); // one small row per day; needed for the best streak
  const st = streaks(steps, stepGoal, today);
  const week = lastDays(today, 7).filter((d) => d in steps);
  const weekAvg = week.length ? Math.round(week.reduce((s, d) => s + steps[d], 0) / week.length) : 0;

  const points = weightsSince(0).map((w) => ({ t: w.loggedAt, kg: w.weightKg }));
  const lastKg = points.at(-1)?.kg;
  const now = dayRange(today)[1] - 1; // end of today: keeps render pure and rolls over with useToday
  const goalInfo = goal
    ? { startKg: goal.startWeightKg, targetKg: goal.targetWeightKg, startT: goal.createdAt, targetT: dayRange(goal.targetDate)[0] }
    : undefined;

  const enter = (i: number) => (reduced ? undefined : FadeInDown.delay(60 * i).springify().damping(18));

  return (
    <Screen
      refreshing={pulling}
      onRefresh={() => {
        setPulling(true);
        refreshSteps(true).finally(() => setPulling(false));
      }}>
      <Animated.View entering={enter(0)}>
        <Text variant="h1">Progress</Text>
        <Text variant="body" tone="muted">
          Small steps, every day.
        </Text>
      </Animated.View>
      <Animated.View entering={enter(1)}>
        <SummaryTiles
          current={st.current}
          best={st.best}
          todayDone={st.todayDone}
          weekAvg={weekAvg}
          weightChange={lastKg != null && points.length ? lastKg - points[0].kg : null}
        />
      </Animated.View>
      <Animated.View entering={enter(2)}>
        <WeightProgressCard points={points} now={now} goal={goalInfo} />
      </Animated.View>
      <Animated.View entering={enter(3)}>
        <StepsCard steps={steps} goal={stepGoal} today={today} />
      </Animated.View>
      <Animated.View entering={enter(4)}>
        <StreakCard steps={steps} goal={stepGoal} today={today} current={st.current} />
      </Animated.View>
      <Animated.View entering={enter(5)}>
        <BadgesCard earned={listAchievements()} />
      </Animated.View>
      <View className="h-2" />
    </Screen>
  );
}
