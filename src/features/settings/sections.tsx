import { router } from 'expo-router';
import {
  BellIcon,
  CloudArrowUpIcon,
  DeviceMobileIcon,
  DownloadSimpleIcon,
  FootprintsIcon,
  GearSixIcon,
  ShieldCheckIcon,
  TargetIcon,
  TrashIcon,
  WarningCircleIcon,
} from 'phosphor-react-native';
import { useState, type ReactNode } from 'react';
import { Alert, View } from 'react-native';

import { Button, Card, Chip, SwitchRow, Text } from '@/components/ui';
import { deleteAllMyData } from '@/features/data/delete';
import { shareCsvExport, shareJsonExport, type CsvKind } from '@/features/data/export';
import { StepSourceRow } from '@/features/home/step-source-row';
import { ageFrom, startEditPlan } from '@/features/onboarding/edit';
import { openNotificationSettings, setReminder, useReminders, type PermissionResult } from '@/features/reminders/reminders';
import { countUnsynced, getSyncValue, useDbVersion, type Goal, type Profile } from '@/lib/db';
import { haptics, useFeedbackSettings } from '@/lib/feedback';
import { syncConfigured, syncNow, useSync } from '@/lib/sync';
import { crashReportsAvailable, usageStatsAvailable, useTelemetry } from '@/lib/telemetry';
import { fmtHeight, fmtWater, fmtWeight, useUnit } from '@/lib/units';
import { usePalette } from '@/theme/use-palette';

import { loadUnitsFromProfile, UnitToggle } from './units';

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <Card className="gap-4">
      <View className="flex-row items-center gap-2">
        {icon}
        <Text variant="label" tone="muted">
          {title}
        </Text>
      </View>
      {children}
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text tone="muted">{label}</Text>
      <Text variant="bodyStrong" tabular>
        {value}
      </Text>
    </View>
  );
}

const ACTIVITY = { sedentary: 'Mostly sitting', light: 'Lightly active', moderate: 'Active', active: 'Very active' } as const;
const SEX = { male: 'Male', female: 'Female', other: 'Other' } as const;

/* ---------- me & my plan ---------- */

export function PlanSection({ profile, goal, latestKg }: { profile?: Profile; goal?: Goal; latestKg?: number }) {
  const c = usePalette();
  const u = useUnit();
  const age = ageFrom(profile?.birthDate);
  const goalDate = goal ? new Date(goal.targetDate + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  return (
    <Section icon={<TargetIcon color={c.primary} size={22} weight="duotone" />} title="Me and my plan">
      <View className="gap-2.5">
        {profile?.heightCm != null && <Row label="Height" value={fmtHeight(profile.heightCm, u)} />}
        {age != null && <Row label="Age" value={`${age} years`} />}
        {profile?.sex && <Row label="Sex" value={SEX[profile.sex]} />}
        {profile?.activityLevel && <Row label="Activity" value={ACTIVITY[profile.activityLevel]} />}
        {latestKg != null && <Row label="Weight now" value={fmtWeight(latestKg, u)} />}
        {goal && <Row label="Goal" value={`${fmtWeight(goal.targetWeightKg, u)} by ${goalDate}`} />}
        {goal && <Row label="Every day" value={`${goal.dailySteps.toLocaleString()} steps · ${goal.dailyKcal} kcal · ${fmtWater(goal.dailyWaterMl, u)}`} />}
      </View>
      <Button label="Edit my plan" variant="secondary" size="md" fullWidth onPress={startEditPlan} />
      <Text variant="caption" tone="muted">
        Answer the questions again (your answers are filled in) to get a new plan. Your history stays.
      </Text>
    </Section>
  );
}

/* ---------- steps ---------- */

export function StepsSection({ stepsToday }: { stepsToday: number }) {
  const c = usePalette();
  return (
    <Section icon={<FootprintsIcon color={c.primary} size={22} weight="duotone" />} title="Step counting">
      <StepSourceRow stepsToday={stepsToday} />
    </Section>
  );
}

/* ---------- settings ---------- */

export function SettingsSection() {
  const c = usePalette();
  const { soundOn, hapticsOn, setSoundOn, setHapticsOn } = useFeedbackSettings();
  const { crashReports, usageStats } = useTelemetry();
  return (
    <Section icon={<GearSixIcon color={c.primary} size={22} weight="duotone" />} title="Settings">
      <View className="gap-2">
        <Text variant="bodyStrong">Units</Text>
        <UnitToggle labels={{ metric: 'Metric (kg, km)', imperial: 'Imperial (lb, mi)' }} />
      </View>
      <SwitchRow label="Sounds" hint="Small sounds on taps and goals" value={soundOn} onChange={setSoundOn} />
      <SwitchRow label="Vibration" hint="Haptic feedback" value={hapticsOn} onChange={setHapticsOn} />
      {crashReportsAvailable && (
        <SwitchRow label="Send crash reports" hint="What broke, so it can be fixed. Never your health data." value={crashReports} onChange={(v) => useTelemetry.setState({ crashReports: v })} />
      )}
      {usageStatsAvailable && (
        <SwitchRow label="Share anonymous usage" hint="Which screens are used, to make the app better. No health data, no name." value={usageStats} onChange={(v) => useTelemetry.setState({ usageStats: v })} />
      )}
    </Section>
  );
}

/* ---------- reminders ---------- */

const hourLabel = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const WEEKDAYS: [number, string][] = [
  [2, 'Monday'],
  [7, 'Saturday'],
  [1, 'Sunday'],
];

export function RemindersSection() {
  const c = usePalette();
  const r = useReminders();
  const [problem, setProblem] = useState<PermissionResult | null>(null);

  const toggle = async <K extends 'water' | 'steps' | 'weighIn'>(kind: K, on: boolean) => {
    const res = await setReminder(kind, { on } as never);
    setProblem(res === 'granted' ? null : res);
    if (res === 'granted' && on) haptics.success();
  };

  return (
    <Section icon={<BellIcon color={c.primary} size={22} weight="duotone" />} title="Reminders">
      <SwitchRow
        label="Drink water"
        hint={`Every ${r.water.everyHours} h from ${hourLabel(r.water.fromHour)} to ${hourLabel(r.water.toHour)}, until your goal is reached`}
        value={r.water.on}
        onChange={(v) => toggle('water', v)}
      />
      {r.water.on && (
        <View className="flex-row flex-wrap gap-2">
          {[1, 2, 3].map((h) => (
            <Chip key={h} label={`Every ${h} h`} selected={r.water.everyHours === h} onPress={() => setReminder('water', { everyHours: h })} />
          ))}
        </View>
      )}

      <SwitchRow label="Evening walk" hint={`At ${hourLabel(r.steps.hour)} if you have not reached your step goal`} value={r.steps.on} onChange={(v) => toggle('steps', v)} />
      {r.steps.on && (
        <View className="flex-row flex-wrap gap-2">
          {[17, 18, 19, 20].map((h) => (
            <Chip key={h} label={hourLabel(h)} selected={r.steps.hour === h} onPress={() => setReminder('steps', { hour: h })} />
          ))}
        </View>
      )}

      <SwitchRow
        label="Weekly weigh-in"
        hint={`${WEEKDAYS.find(([d]) => d === r.weighIn.weekday)?.[1] ?? 'Monday'} at ${hourLabel(r.weighIn.hour)}`}
        value={r.weighIn.on}
        onChange={(v) => toggle('weighIn', v)}
      />
      {r.weighIn.on && (
        <View className="flex-row flex-wrap gap-2">
          {WEEKDAYS.map(([d, name]) => (
            <Chip key={d} label={name} selected={r.weighIn.weekday === d} onPress={() => setReminder('weighIn', { weekday: d })} />
          ))}
        </View>
      )}

      {problem && (
        <View className="flex-row gap-3 rounded-2xl bg-surface-2 p-3">
          <WarningCircleIcon color={c.warning} size={20} weight="duotone" />
          <View className="flex-1 gap-2">
            <Text variant="caption" tone="muted">
              {problem === 'blocked' ? 'Notifications are turned off for Healthy. Allow them in Settings to get reminders.' : 'Reminders need permission to show notifications.'}
            </Text>
            {problem === 'blocked' && (
              <View className="flex-row">
                <Button label="Open settings" size="sm" variant="secondary" onPress={openNotificationSettings} />
              </View>
            )}
          </View>
        </View>
      )}
    </Section>
  );
}

/* ---------- sync (Step 15) ---------- */

function timeAgo(ms: number) {
  const min = Math.round((Date.now() - ms) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export function SyncSection() {
  'use no memo'; // reads SQLite during render (unsynced count, last sync)
  useDbVersion();
  const c = usePalette();
  const { syncing, error } = useSync();
  const [done, setDone] = useState<string | null>(null);

  if (!syncConfigured) {
    return (
      <Section icon={<CloudArrowUpIcon color={c.primary} size={22} weight="duotone" />} title="Backup and sync">
        <Text tone="muted">Everything is saved on this phone. Backup is not set up in this version of the app.</Text>
      </Section>
    );
  }

  const movedAt = Number(getSyncValue('moved_at')) || null;
  if (movedAt) {
    return (
      <Section icon={<CloudArrowUpIcon color={c.primary} size={22} weight="duotone" />} title="Backup and sync">
        <Text tone="muted">
          Your player moved to another phone on {new Date(movedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}. This phone no longer backs up; its data stays here until you
          delete it below.
        </Text>
      </Section>
    );
  }

  const last = Number(getSyncValue('last_synced_at')) || null;
  const unsynced = Object.values(countUnsynced()).reduce((a, b) => a + b, 0);

  async function sync() {
    setDone(null);
    try {
      const r = await syncNow();
      loadUnitsFromProfile(); // a pulled profile may carry another unit choice
      haptics.success();
      setDone(r.pulled ? `Backed up. ${r.pulled} ${r.pulled === 1 ? 'change' : 'changes'} downloaded.` : 'Everything is backed up.');
    } catch {
      haptics.warning(); // message comes from useSync().error
    }
  }

  return (
    <Section icon={<CloudArrowUpIcon color={c.primary} size={22} weight="duotone" />} title="Backup and sync">
      <View className="gap-1">
        <Text variant="bodyStrong">{last ? `Last synced ${timeAgo(last)}` : 'Not backed up yet'}</Text>
        <Text tone="muted">
          {unsynced === 0 && last ? 'Everything is backed up.' : `${unsynced} ${unsynced === 1 ? 'change' : 'changes'} only on this phone.`}
        </Text>
      </View>
      {!last && (
        <Text variant="caption" tone="muted">
          Sync copies your data to a private backup, so it is safe if you lose this phone. No account, email or password: only this app can open it.
        </Text>
      )}
      {error && !syncing ? (
        <View className="flex-row gap-3 rounded-2xl bg-surface-2 p-3">
          <WarningCircleIcon color={c.warning} size={20} weight="duotone" />
          <Text variant="caption" tone="muted" className="flex-1">
            {error}
          </Text>
        </View>
      ) : done && !syncing ? (
        <Text variant="caption" tone="success">
          {done}
        </Text>
      ) : null}
      <Button label={syncing ? 'Syncing…' : 'Sync now'} icon={<CloudArrowUpIcon color={c.onPrimary} size={20} weight="bold" />} loading={syncing} onPress={sync} fullWidth />
      <Button label="Move to a new phone" variant="secondary" icon={<DeviceMobileIcon color={c.primary} size={20} />} disabled={syncing} onPress={() => router.push('/transfer/send')} fullWidth />
    </Section>
  );
}

/* ---------- your data ---------- */

const CSV: [CsvKind, string][] = [
  ['steps', 'Steps'],
  ['weight', 'Weight'],
  ['water', 'Water'],
  ['food', 'Food'],
  ['walks', 'Walks'],
];

export function DataSection() {
  const c = usePalette();
  const [busy, setBusy] = useState(false);

  async function run(job: () => Promise<void>) {
    setBusy(true);
    try {
      await job();
    } catch {
      haptics.error();
      Alert.alert('Export failed', 'Could not create the file. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete() {
    haptics.warning();
    Alert.alert('Delete all my data?', 'Your profile, plan, steps, walks and every log will be removed from this phone. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Continue',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Are you sure?', 'Tip: export your data first if you want a copy.', [
            { text: 'Keep my data', style: 'cancel' },
            {
              text: 'Delete everything',
              style: 'destructive',
              onPress: async () => {
                try {
                  await deleteAllMyData();
                } catch (e) {
                  Alert.alert('Nothing was deleted', e instanceof Error ? e.message : 'Please try again.');
                  return;
                }
                haptics.warning();
                if (router.canDismiss()) router.dismissAll();
                router.replace('/');
              },
            },
          ]),
      },
    ]);
  }

  return (
    <Section icon={<ShieldCheckIcon color={c.primary} size={22} weight="duotone" />} title="Your data">
      <Text tone="muted">
        No account, no ads. Your health data stays on this phone and is never sold. Location is used only while you record a walk.
      </Text>
      <Button
        label="Export all (JSON)"
        variant="secondary"
        size="md"
        fullWidth
        loading={busy}
        icon={<DownloadSimpleIcon color={c.primary} size={18} />}
        onPress={() => run(shareJsonExport)}
      />
      <View className="gap-2">
        <Text variant="caption" tone="muted">
          Or one table as CSV (for Excel or Google Sheets):
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {CSV.map(([kind, label]) => (
            <Chip key={kind} label={label} onPress={() => !busy && run(() => shareCsvExport(kind))} />
          ))}
        </View>
      </View>
      <Button label="Delete my data" variant="danger" size="md" fullWidth icon={<TrashIcon color="#FFFFFF" size={18} />} onPress={confirmDelete} />
    </Section>
  );
}
