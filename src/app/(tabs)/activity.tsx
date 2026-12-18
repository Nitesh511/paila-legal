import { PauseIcon, PersonSimpleWalkIcon, PlayIcon, WarningCircleIcon } from 'phosphor-react-native';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { RouteTrace } from '@/components/charts/route-trace';
import { Button, Card, PressableScale, Screen, Text } from '@/components/ui';
import { Pulse } from '@/features/intro/parallax';
import { Countdown } from '@/features/tracking/countdown';
import { decodePolyline, formatDuration, formatPace, paceSecPerKm } from '@/features/tracking/geo';
import { HoldToStop } from '@/features/tracking/hold-button';
import { GpsSignal, Stat, WalkStatsRow, walkDate } from '@/features/tracking/parts';
import {
  discardWalk,
  openLocationSettings,
  pauseWalk,
  prepareWalk,
  resumeWalk,
  saveWalk,
  startWalk,
  stopWalk,
  useWalk,
  walkAvailable,
  walkSummary,
  type StartResult,
} from '@/features/tracking/walk';
import { lastActivity, useDbVersion } from '@/lib/db';
import { haptics, playSound } from '@/lib/feedback';
import { distanceUnit, elevationUnit, fmtDistance, paceUnit, toElevation, toPace, useUnit } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

/** Activity tab (PDF 8): Start → 3-2-1 → live stats + route → hold to stop → save. */
export default function ActivityScreen() {
  const status = useWalk((s) => s.status);
  const [countdown, setCountdown] = useState(false);
  const onCountdownDone = useCallback(() => {
    startWalk();
    setCountdown(false);
  }, []);

  return (
    <View style={{ flex: 1 }}>
      {status === 'recording' || status === 'paused' ? <LiveWalk /> : status === 'stopped' ? <WalkSummary /> : <ReadyToWalk onGo={() => setCountdown(true)} />}
      {countdown && <Countdown onDone={onCountdownDone} />}
    </View>
  );
}

/* ---------- ready ---------- */

const PROBLEMS: Record<Exclude<StartResult, 'started' | 'granted'>, { title: string; body: string; settings?: boolean }> = {
  unavailable: { title: 'Needs the Healthy app build', body: 'Walk tracking uses our own GPS recorder, which is not in Expo Go. Open the development build instead.' },
  denied: { title: 'Location is needed', body: 'Healthy uses your location only while you record a walk, to draw the route and measure distance.' },
  blocked: { title: 'Location is turned off for Healthy', body: 'Allow location "While using the app" in Settings, then tap Start again.', settings: true },
  'gps-off': { title: 'Location is off', body: "Turn on your phone's location (GPS), then tap Start again.", settings: true },
};

function ReadyToWalk({ onGo }: { onGo: () => void }) {
  'use no memo'; // reads the last walk from SQLite during render (see useDbVersion)
  useDbVersion();
  const c = usePalette();
  const reduced = useReducedMotion();
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | null>(walkAvailable ? null : 'unavailable');
  const [busy, setBusy] = useState(false);
  const last = lastActivity();
  const route = last?.polyline ? decodePolyline(last.polyline) : [];

  async function start() {
    haptics.press();
    setBusy(true);
    const r = await prepareWalk().finally(() => setBusy(false));
    if (r === 'started' || r === 'granted') {
      setProblem(null);
      onGo();
    } else {
      haptics.warning();
      setProblem(r);
    }
  }

  const p = problem ? PROBLEMS[problem] : null;
  return (
    <Screen>
      <Animated.View entering={reduced ? undefined : FadeInDown.springify().damping(18)}>
        <Text variant="h1">Ready for a walk?</Text>
        <Text tone="muted">We record your route, time, distance and pace, even with the screen locked.</Text>
      </Animated.View>

      <View className="items-center py-6">
        <View style={{ width: 220, height: 220, alignItems: 'center', justifyContent: 'center' }}>
          <Pulse to={1.12} duration={1600} style={{ position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: c.energy, opacity: 0.15 }}>
            <View />
          </Pulse>
          <PressableScale accessibilityRole="button" accessibilityLabel="Start walk" disabled={busy} onPress={start}>
            <View style={{ width: 172, height: 172, borderRadius: 86, backgroundColor: c.energy, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <PersonSimpleWalkIcon color="#FFFFFF" size={48} weight="duotone" />
              <Text variant="h2" color="#FFFFFF">
                {busy ? '…' : 'Start'}
              </Text>
            </View>
          </PressableScale>
        </View>
      </View>

      {p && (
        <Animated.View entering={reduced ? undefined : FadeIn}>
          <Card className="flex-row gap-3">
            <WarningCircleIcon color={c.warning} size={24} weight="duotone" />
            <View className="flex-1 gap-2">
              <Text variant="bodyStrong">{p.title}</Text>
              <Text variant="caption" tone="muted">
                {p.body}
              </Text>
              {p.settings && (
                <View className="flex-row">
                  <Button label="Open settings" size="sm" variant="secondary" onPress={openLocationSettings} />
                </View>
              )}
            </View>
          </Card>
        </Animated.View>
      )}

      {last ? (
        <PressableScale accessibilityRole="button" accessibilityLabel="Open last walk" onPress={() => router.push(`/history/${last.id}`)}>
          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text variant="label" tone="muted">
                Last walk
              </Text>
              <Text variant="caption" tone="muted">
                {walkDate(last.startedAt)}
              </Text>
            </View>
            {route.length > 1 && <RouteTrace points={route} height={130} />}
            <WalkStatsRow a={last} />
          </Card>
        </PressableScale>
      ) : (
        <Text variant="caption" tone="muted" className="text-center">
          Your walks will show here.
        </Text>
      )}
    </Screen>
  );
}

/* ---------- live ---------- */

const ERRORS: Record<string, string> = {
  'gps-off': "Location was switched off. Turn it back on to keep recording your route.",
  'location-permission': 'Location permission was removed. Allow it in Settings to keep recording.',
  'no-gps': 'This phone has no GPS, so we cannot record a route.',
};

function LiveWalk() {
  const c = usePalette();
  const u = useUnit();
  const w = useWalk();
  const paused = w.status === 'paused';
  const pace = paceSecPerKm(w.track.distanceM, w.activeMs);
  const error = w.error ? (ERRORS[w.error] ?? 'The GPS recorder stopped. Keep the app open to continue.') : null;

  return (
    <Screen>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: paused ? c.warning : c.danger }} />
          <Text variant="label">{paused ? 'Paused' : 'Recording'}</Text>
        </View>
        <GpsSignal accuracy={w.gpsAccuracy} />
      </View>

      <View className="items-center">
        <Text variant="statHero" tabular style={{ fontSize: 72, lineHeight: 80 }} tone={paused ? 'muted' : 'default'}>
          {formatDuration(w.activeMs)}
        </Text>
        <Text variant="label" tone="muted">
          Time
        </Text>
      </View>

      <Card className="gap-4">
        <View className="flex-row gap-3">
          <Stat label="Distance" value={fmtDistance(w.track.distanceM, u)} unit={distanceUnit(u)} tone="energy" big />
          <Stat label="Pace" value={formatPace(toPace(pace, u))} unit={paceUnit(u)} big />
        </View>
        <View className="flex-row gap-3">
          <Stat label="Steps" value={w.steps ? w.steps.toLocaleString() : '–'} tone="primary" />
          <Stat label="Calories" value={String(Math.round(w.track.kcal))} unit="kcal" />
        </View>
      </Card>

      {error && (
        <Card className="flex-row gap-3">
          <WarningCircleIcon color={c.warning} size={22} weight="duotone" />
          <Text variant="caption" tone="muted" className="flex-1">
            {error}
          </Text>
        </Card>
      )}

      <RouteTrace points={w.track.kept} height={180} live={!paused} />

      <View className="flex-row items-start justify-center gap-10 pt-2">
        <View className="items-center gap-2">
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={paused ? 'Resume walk' : 'Pause walk'}
            onPress={() => {
              haptics.press();
              playSound('tap');
              if (paused) resumeWalk();
              else pauseWalk();
            }}>
            <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: paused ? c.primary : c.surface2, alignItems: 'center', justifyContent: 'center' }}>
              {paused ? <PlayIcon color={c.onPrimary} size={34} weight="fill" /> : <PauseIcon color={c.text} size={34} weight="fill" />}
            </View>
          </PressableScale>
          <Text variant="caption" tone="muted">
            {paused ? 'Resume' : 'Pause'}
          </Text>
        </View>
        <HoldToStop onDone={stopWalk} />
      </View>
    </Screen>
  );
}

/* ---------- summary ---------- */

function WalkSummary() {
  const u = useUnit();
  const w = useWalk();
  const sum = walkSummary(w);
  const noRoute = w.track.kept.length < 2;

  function save() {
    const id = saveWalk();
    haptics.success();
    playSound('success');
    if (id) router.push(`/history/${id}`);
  }

  function discard() {
    Alert.alert('Discard this walk?', 'It will not be saved.', [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          discardWalk();
          haptics.tap();
        },
      },
    ]);
  }

  return (
    <Screen>
      <View>
        <Text variant="h1">Nice walk! 🎉</Text>
        <Text tone="muted">{walkDate(w.startedAt)}</Text>
      </View>
      {noRoute ? (
        <Card>
          <Text variant="caption" tone="muted">
            We could not get a GPS route this time (indoors or weak signal). You can still save the time and steps.
          </Text>
        </Card>
      ) : (
        <RouteTrace points={w.track.kept} height={220} />
      )}
      <Card className="gap-4">
        <View className="flex-row gap-3">
          <Stat label="Distance" value={fmtDistance(sum.distanceM, u)} unit={distanceUnit(u)} tone="energy" big />
          <Stat label="Time" value={formatDuration(sum.movingSec * 1000)} big />
        </View>
        <View className="flex-row gap-3">
          <Stat label={`Pace ${paceUnit(u)}`} value={formatPace(toPace(sum.avgPaceSKm, u))} />
          <Stat label="Steps" value={sum.steps ? sum.steps.toLocaleString() : '–'} tone="primary" />
          <Stat label="kcal" value={String(sum.kcal)} />
        </View>
        {sum.elevGainM > 0 && (
          <Text variant="caption" tone="muted">
            Climbed {Math.round(toElevation(sum.elevGainM, u))} {elevationUnit(u)}
          </Text>
        )}
      </Card>
      <Button label="Save walk" onPress={save} fullWidth />
      <Button label="Discard" variant="ghost" onPress={discard} fullWidth />
    </Screen>
  );
}
