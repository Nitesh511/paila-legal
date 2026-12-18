import { router } from 'expo-router';
import { DropIcon, FireIcon, FootprintsIcon, InfoIcon, ScalesIcon, ShieldWarningIcon } from 'phosphor-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { BmiGauge, CountUp, ProgressRing, WaterGlasses, WeightProjection } from '@/components/charts';
import { Button, Card, Screen, Text } from '@/components/ui';
import { useOnboarding } from '@/features/onboarding/draft';
import { buildPlan, type BmiCategory, type Plan } from '@/features/plan/engine';
import { addWeight, getProfile, recentWeights, saveGoal, updateProfile } from '@/lib/db';
import { fmtGlass, fmtWater, fmtWeight, useUnit, useUnits } from '@/lib/units';
import { haptics, playSound } from '@/lib/feedback';
import { track } from '@/lib/telemetry';
import { dayKey } from '@/lib/time';
import { usePalette } from '@/theme/use-palette';

const BMI_LABEL: Record<BmiCategory, string> = { underweight: 'Underweight', normal: 'Healthy', overweight: 'Overweight', obese: 'Obese' };

/** Delays (ms) for the staggered reveal. */
const T = { gauge: 250, kcal: 1500, water: 1800, steps: 2100, weight: 2400, done: 3700 };

/** Step 7 · BMI gauge and animated plan reveal, then save everything to SQLite (PDF 5 + 8). */
export default function PlanScreen() {
  const c = usePalette();
  const reduced = useReducedMotion();
  const d = useOnboarding();
  const u = useUnit();
  const [today] = useState(() => new Date());

  const plan =
    d.sex && d.activity
      ? buildPlan({ sex: d.sex, age: d.age, heightCm: d.heightCm, weightKg: d.weightKg, targetKg: d.targetKg ?? d.weightKg, weeks: d.weeks, activity: d.activity }, today)
      : null;

  // Celebrate once the reveal has finished.
  useEffect(() => {
    if (!plan) return;
    const t = setTimeout(() => {
      haptics.success();
      playSound('success');
    }, reduced ? 100 : T.done);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!plan) {
    // Missing answers (e.g. draft cleared): go back to the first question.
    return (
      <Screen>
        <Text variant="h2">A few answers are missing</Text>
        <Button label="Start again" onPress={() => router.replace('/onboarding')} />
      </Screen>
    );
  }

  const enter = (ms: number) => (reduced ? undefined : FadeInDown.delay(ms).springify().damping(16));
  const goalLine =
    plan.direction === 'maintain'
      ? 'Keep your weight steady and feel great'
      : `${plan.direction === 'lose' ? 'Lose' : 'Gain'} ${fmtWeight(plan.weeklyRateKg, u, 2)} a week for ${plan.weeks} weeks`;

  return (
    <Screen>
      <Animated.View entering={enter(0)} style={{ gap: 4 }}>
        <Text variant="overline" tone="primary">
          Your plan is ready
        </Text>
        <Text variant="display">Here is your plan</Text>
        <Text tone="muted">{goalLine}</Text>
      </Animated.View>

      <Card className="items-center py-6">
        <BmiGauge bmi={plan.bmi} label={BMI_LABEL[plan.bmiCategory]} delay={T.gauge} size={260} />
      </Card>

      {plan.adjusted && (
        <Animated.View entering={enter(T.kcal - 200)}>
          <Card className="gap-2 border-warning">
            <View className="flex-row items-center gap-2">
              <ShieldWarningIcon color={c.warning} size={22} weight="fill" />
              <Text variant="bodyStrong">We adjusted your plan to keep it safe</Text>
            </View>
            {plan.notes.map((n) => (
              <Text key={n} variant="caption" tone="muted">
                • {n}
              </Text>
            ))}
          </Card>
        </Animated.View>
      )}

      <Animated.View entering={enter(T.kcal)}>
        <StatCard icon={<FireIcon color={c.energy} size={24} weight="duotone" />} title="Calories a day">
          <CountUp value={plan.dailyKcal} delay={T.kcal} variant="h1" tone="energy" suffix=" kcal" />
          <Text variant="caption" tone="muted">
            You burn about {plan.tdee.toLocaleString()} kcal a day
            {plan.dailyAdjustKcal !== 0 ? ` · ${plan.dailyAdjustKcal > 0 ? '+' : '−'}${Math.abs(plan.dailyAdjustKcal)} kcal for your goal` : ''}
          </Text>
        </StatCard>
      </Animated.View>

      <Animated.View entering={enter(T.water)}>
        <StatCard
          icon={<DropIcon color={c.water} size={24} weight="duotone" />}
          title="Water a day"
          right={
            <Text variant="h2" tone="water" tabular>
              {fmtWater(plan.dailyWaterMl, u)}
            </Text>
          }>
          <WaterGlasses count={plan.waterGlasses} delay={T.water + 200} />
          <Text variant="caption" tone="muted">
            {plan.waterGlasses} glasses of {fmtGlass(250, u)}
          </Text>
        </StatCard>
      </Animated.View>

      <Animated.View entering={enter(T.steps)}>
        <Card className="flex-row items-center gap-4">
          <ProgressRing progress={0.75} size={84} stroke={10} delay={T.steps + 150}>
            <FootprintsIcon color={c.primary} size={26} weight="duotone" />
          </ProgressRing>
          <View className="flex-1 gap-0.5">
            <Text variant="label" tone="muted">
              Steps a day
            </Text>
            <CountUp value={plan.dailySteps} delay={T.steps} variant="h1" tone="primary" />
            <Text variant="caption" tone="muted">
              We will raise it slowly as you get fitter
            </Text>
          </View>
        </Card>
      </Animated.View>

      <Animated.View entering={enter(T.weight)}>
        <StatCard icon={<ScalesIcon color={c.weight} size={24} weight="duotone" />} title={plan.direction === 'maintain' ? 'Your weight' : 'Your journey'}>
          <WeightProjection startKg={d.weightKg} targetKg={plan.targetKg} targetDate={plan.targetDate} delay={T.weight + 150} />
        </StatCard>
      </Animated.View>

      <Animated.View entering={enter(T.weight + 300)} style={{ gap: 12 }}>
        <View className="flex-row items-start gap-2 px-1">
          <InfoIcon color={c.muted} size={16} style={{ marginTop: 2 }} />
          <Text variant="caption" tone="muted" className="flex-1">
            This is general wellness guidance, not medical advice.
            {plan.seeDoctor ? ' Please talk to a doctor before you start.' : ' Talk to a doctor if you have a health condition.'}
          </Text>
        </View>
        <Button label="Start my plan" fullWidth strong onPress={() => savePlan(d, plan, today)} />
        <Button label="Change answers" variant="ghost" fullWidth onPress={() => router.back()} />
      </Animated.View>
    </Screen>
  );
}

/** Saves profile answers, the goal and the first weight to SQLite, then opens Home. */
function savePlan(d: ReturnType<typeof useOnboarding.getState>, plan: Plan, today: Date) {
  const p = getProfile();
  if (!p) return router.replace('/');
  const birth = new Date(today);
  birth.setFullYear(birth.getFullYear() - d.age);
  updateProfile(p.id, {
    sex: d.sex ?? undefined,
    birthDate: dayKey(birth),
    heightCm: d.heightCm,
    activityLevel: d.activity ?? undefined,
    units: useUnits.getState().units,
    onboardedAt: p.onboardedAt ?? Date.now(),
  });
  saveGoal({
    startWeightKg: d.weightKg,
    targetWeightKg: plan.targetKg,
    targetDate: plan.targetDate,
    weeklyRateKg: plan.weeklyRateKg,
    dailyKcal: plan.dailyKcal,
    dailyWaterMl: plan.dailyWaterMl,
    dailySteps: plan.dailySteps,
  });
  // Editing the plan later (Profile) must not add a duplicate weigh-in
  const latest = recentWeights(1)[0];
  if (!latest || Math.abs(latest.weightKg - d.weightKg) >= 0.05) addWeight(d.weightKg);
  track(p.onboardedAt ? 'plan_edited' : 'onboarding_done');
  d.reset();
  haptics.success();
  if (p.onboardedAt) {
    // "Edit my plan": the tabs are still mounted under the onboarding stack, so go back to them
    // (replace would stack a second Tabs navigator on top).
    router.dismissTo('/(tabs)');
  } else {
    router.dismissAll();
    router.replace('/(tabs)');
  }
}

function StatCard({ icon, title, right, children }: { icon: ReactNode; title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-2">
        {icon}
        <Text variant="label" tone="muted" className="flex-1">
          {title}
        </Text>
        {right}
      </View>
      {children}
    </Card>
  );
}
