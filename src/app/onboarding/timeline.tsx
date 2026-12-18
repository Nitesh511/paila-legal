import { CalendarCheckIcon, WarningIcon } from 'phosphor-react-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { RulerPicker } from '@/components/pickers';
import { Button, Card, Text } from '@/components/ui';
import { OnboardingFrame } from '@/features/onboarding/frame';
import { useOnboarding } from '@/features/onboarding/draft';
import { MAX_GAIN_PER_WEEK, MAX_LOSS_PER_WEEK, paceFor } from '@/features/plan/pace';
import { haptics } from '@/lib/feedback';
import { fmtWeight, useUnit } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

const weekLabel = (v: number) => `${v}w`;

/** 6 · Timeline: weeks on a ruler with month markers; turns red when the pace is unsafe (PDF 5 + 8). */
export default function TimelineScreen() {
  const c = usePalette();
  const u = useUnit();
  const { weightKg, targetKg, weeks, set } = useOnboarding();
  const target = targetKg ?? weightKg;
  const pace = paceFor(weightKg, target, weeks);
  const [today] = useState(() => Date.now());
  const date = new Date(today + weeks * 7 * 864e5);
  const dateLabel = date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  // A warning buzz the moment the pace becomes unsafe.
  const wasSafe = useRef(pace.safe);
  useEffect(() => {
    if (wasSafe.current && !pace.safe) haptics.warning();
    wasSafe.current = pace.safe;
  }, [pace.safe]);

  const verb = pace.direction === 'lose' ? 'Losing' : 'Gaining';
  const limit = pace.direction === 'lose' ? MAX_LOSS_PER_WEEK : MAX_GAIN_PER_WEEK;

  return (
    <OnboardingFrame
      step="timeline"
      title="By when?"
      subtitle={pace.direction === 'maintain' ? 'You want to keep your weight. Pick how long to follow the plan.' : 'Slow and steady lasts. Choose your timeline.'}
      footer={
        // Space is always reserved, so the ruler never jumps when the warning appears.
        <View style={{ minHeight: 132, justifyContent: 'flex-end' }}>
          {!pace.safe ? (
          <Card className="gap-3 border-danger p-4">
            <View className="flex-row items-center gap-3">
              <WarningIcon color={c.danger} size={22} weight="fill" />
              <Text variant="caption" tone="muted" className="flex-1">
                {verb} {fmtWeight(pace.perWeek, u, 2)} a week is too fast. We recommend at most {fmtWeight(limit, u, u === 'imperial' ? 1 : 2)} a week.
              </Text>
            </View>
            <Button label={`Use a safe date (${pace.suggestedWeeks} weeks)`} size="sm" variant="secondary" onPress={() => set({ weeks: Math.min(104, pace.suggestedWeeks) })} />
          </Card>
        ) : null}
        </View>
      }>
      <View className="flex-1 justify-center gap-8">
        <View className="items-center gap-2">
          <Text variant="statHero" tone={pace.safe ? 'default' : 'danger'} tabular>
            {weeks}
            <Text variant="h2" tone="muted">
              {' '}
              weeks
            </Text>
          </Text>
          <View className="flex-row items-center gap-2">
            <CalendarCheckIcon color={c.muted} size={18} />
            <Text variant="label" tone="muted">
              {dateLabel}
            </Text>
          </View>
          {pace.direction !== 'maintain' && (
            <View className="rounded-full bg-surface-2 px-4 py-1.5">
              <Text variant="label" tone={pace.safe ? 'success' : 'danger'} tabular>
                {pace.direction === 'lose' ? '−' : '+'}
                {fmtWeight(pace.perWeek, u, 2)} / week {pace.safe ? '· safe pace' : '· too fast'}
              </Text>
            </View>
          )}
        </View>
        <RulerPicker
          min={2}
          max={104}
          step={1}
          value={weeks}
          onChange={(v) => set({ weeks: v })}
          majorEvery={4}
          midEvery={2}
          spacing={16}
          thickness={100}
          formatLabel={weekLabel}
          pointerColor={pace.safe ? c.primary : c.danger}
          accessibilityLabel="Weeks to reach your goal"
        />
      </View>
    </OnboardingFrame>
  );
}
