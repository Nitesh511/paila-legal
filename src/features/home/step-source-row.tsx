import { ArrowsClockwiseIcon, FootprintsIcon, WarningCircleIcon } from 'phosphor-react-native';
import { Platform, View } from 'react-native';

import { Button, PressableScale, Text } from '@/components/ui';
import { HEALTH_APP_NAME, stepSource } from '@/features/health/sources';
import { connectSteps, disconnectSteps, refreshSteps, useSteps, type StepProblem } from '@/features/health/step-sync';
import { haptics } from '@/lib/feedback';
import { usePalette } from '@/theme/use-palette';

const PROBLEM: Record<StepProblem, string> = {
  denied: 'Permission was not given. Allow "Physical activity" / "Motion" for Healthy in your phone settings, then try again.',
  install: 'Install or update Health Connect from the Play Store, then try again.',
  unavailable: 'This phone has no step sensor.',
  'no-dev-build': 'This needs the Healthy development build (Expo Go cannot do it).',
  error: 'Could not read your steps. Pull down to try again.',
};

function hhmm(ms: number) {
  return new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function start(mode: 'phone' | 'health') {
  haptics.tap();
  connectSteps(mode).then((ok) => ok && haptics.success());
}

/** Under the step ring: "Start counting" button, or where steps come from and when they were read. */
export function StepSourceRow({ stepsToday }: { stepsToday: number }) {
  const c = usePalette();
  const { mode, connected, lastReadAt, problem, busy } = useSteps();
  const src = stepSource(mode);
  const healthPossible = stepSource('health') !== null;

  if (!connected) {
    return (
      <View className="w-full gap-2 px-1">
        <Button
          label="Start counting my steps"
          size="md"
          fullWidth
          loading={busy && mode === 'phone'}
          icon={<FootprintsIcon color={c.onPrimary} size={18} weight="fill" />}
          onPress={() => start('phone')}
        />
        <Text variant="caption" tone={problem ? 'warning' : 'muted'} className="text-center">
          {problem
            ? PROBLEM[problem]
            : Platform.OS === 'android'
              ? 'Healthy counts your steps itself using the step sensor in your phone. A small notification shows your steps while it counts. Everything stays on this phone.'
              : 'Healthy counts your steps itself using the motion sensor in your iPhone. Everything stays on this phone.'}
        </Text>
        {healthPossible ? (
          <PressableScale accessibilityLabel={`Use ${HEALTH_APP_NAME} instead`} onPress={() => start('health')}>
            <Text variant="label" tone="primary" className="text-center">
              {busy && mode === 'health' ? 'Connecting…' : `Or use ${HEALTH_APP_NAME} (includes watch steps)`}
            </Text>
          </PressableScale>
        ) : null}
      </View>
    );
  }

  const from = src?.kind === 'apple_health' || src?.kind === 'health_connect' ? `From ${src.name}` : `Counted by ${src?.name ?? 'this phone'}`;

  return (
    <View className="w-full items-center gap-1 px-1">
      <View className="flex-row items-center gap-3">
        <PressableScale
          accessibilityLabel="Refresh steps"
          onPress={() => {
            haptics.tap();
            refreshSteps(true);
          }}>
          <View className="flex-row items-center gap-1.5">
            {problem ? <WarningCircleIcon color={c.warning} size={14} /> : <ArrowsClockwiseIcon color={c.muted} size={14} />}
            <Text variant="caption" tone={problem ? 'warning' : 'muted'}>
              {problem ? PROBLEM[problem] : `${from}${lastReadAt ? ` · ${hhmm(lastReadAt)}` : ''}`}
            </Text>
          </View>
        </PressableScale>
        <PressableScale
          accessibilityLabel="Change step source"
          onPress={() => {
            haptics.tap();
            disconnectSteps();
          }}>
          <Text variant="caption" tone="primary">
            Change
          </Text>
        </PressableScale>
      </View>
      {stepsToday === 0 && !problem ? (
        <Text variant="caption" tone="muted" className="text-center">
          {src?.kind === 'apple_health'
            ? 'Seeing 0? Open the Health app → your picture → Apps → Healthy, and turn on Steps.'
            : src?.kind === 'health_connect'
              ? 'Seeing 0? Steps come from apps that share with Health Connect, like Google Fit, Samsung Health or Fitbit.'
              : 'Take a few steps and they will appear here.'}
        </Text>
      ) : null}
    </View>
  );
}
