import { router } from 'expo-router';
import { CaretLeftIcon } from 'phosphor-react-native';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';

import { Button, PressableScale, Text } from '@/components/ui';
import { motion } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

import { track } from '@/lib/telemetry';

import { nextHref, QUESTION_COUNT, stepIndex, type StepKey } from './steps';

const StyledSafeAreaView = withUniwind(SafeAreaView);

type Props = {
  step: StepKey;
  title: string;
  subtitle?: string;
  children: ReactNode;
  canContinue?: boolean;
  /** Runs before moving on (e.g. fill a default). */
  onContinue?: () => void;
  continueLabel?: string;
  /** Extra content above the Continue button (warnings, notes). */
  footer?: ReactNode;
};

/** Shared layout for every onboarding question: progress bar, back, title, content, Continue. */
export function OnboardingFrame({ step, title, subtitle, children, canContinue = true, onContinue, continueLabel = 'Continue', footer }: Props) {
  const c = usePalette();
  const reduced = useReducedMotion();
  const i = stepIndex(step);
  const progress = useSharedValue(i / QUESTION_COUNT);

  useEffect(() => {
    progress.set(withSpring((i + 1) / QUESTION_COUNT, motion.spring));
  }, [i, progress]);

  useEffect(() => track('onboarding_step', { step }), [step]); // funnel in PostHog (PDF 12)

  const bar = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  return (
    <StyledSafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="flex-row items-center gap-3 px-5 pt-2">
        <PressableScale
          accessibilityLabel="Back"
          disabled={i === 0}
          onPress={() => router.back()}
          style={{ opacity: i === 0 ? 0 : 1 }}>
          <View className="h-10 w-10 items-center justify-center rounded-full bg-surface-2">
            <CaretLeftIcon color={c.text} size={20} weight="bold" />
          </View>
        </PressableScale>
        <View className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
          <Animated.View style={[{ height: '100%', borderRadius: 999, backgroundColor: c.primary }, bar]} />
        </View>
        <Text variant="caption" tone="muted" tabular>
          {i + 1}/{QUESTION_COUNT}
        </Text>
      </View>

      <Animated.View entering={reduced ? undefined : FadeInDown.duration(350)} style={{ paddingHorizontal: 20, paddingTop: 20, gap: 6 }}>
        <Text variant="h1">{title}</Text>
        {subtitle ? <Text tone="muted">{subtitle}</Text> : null}
      </Animated.View>

      <View className="flex-1 px-5 pt-4">{children}</View>

      <View className="gap-3 px-5 pb-3 pt-2">
        {footer}
        <Button
          label={continueLabel}
          fullWidth
          disabled={!canContinue}
          onPress={() => {
            onContinue?.();
            router.push(nextHref(step));
          }}
        />
      </View>
    </StyledSafeAreaView>
  );
}
