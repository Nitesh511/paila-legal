import { Directory, Paths } from 'expo-file-system';

import { StepCounter } from '../../../modules/step-counter';
import { useOnboarding } from '@/features/onboarding/draft';
import { disconnectSteps, useSteps } from '@/features/health/step-sync';
import { cancelAllReminders, DEFAULT_REMINDERS, useReminders } from '@/features/reminders/reminders';
import { discardWalk } from '@/features/tracking/walk';
import { wipeLocalData } from '@/lib/db';
import { useFeedbackSettings } from '@/lib/feedback';
import { deleteRemoteAccount } from '@/lib/sync';
import { DEFAULT_TELEMETRY, track, useTelemetry } from '@/lib/telemetry';
import { useUnits } from '@/lib/units';

/**
 * "Delete my data" (PDF 11): removes everything Healthy keeps on this phone, so the app is like a
 * fresh install. If this phone has synced, the cloud copy (Supabase anonymous user, its rows and
 * photo) is deleted first; when that fails (e.g. offline) this throws and nothing on the phone is
 * touched, so the user can try again.
 *
 * Covers: SQLite rows, the key-value store (settings, flags), in-memory stores (so they do not
 * write old values back), scheduled reminders, a walk being recorded, the native step counter's
 * own day buckets, profile photos and export files. Data in Apple Health / Health Connect is
 * not ours and is left alone.
 */
export async function deleteAllMyData() {
  await deleteRemoteAccount();
  track('data_deleted');
  await cancelAllReminders();
  discardWalk();
  disconnectSteps();
  try {
    StepCounter?.clearData?.();
  } catch {}

  for (const dir of [new Directory(Paths.document, 'avatars')]) {
    try {
      if (dir.exists) dir.delete();
    } catch {}
  }
  try {
    for (const item of new Directory(Paths.cache).list()) {
      if (item.name.startsWith('healthy-')) item.delete();
    }
  } catch {}

  wipeLocalData();

  // The stores still hold the old values in memory; put them back to defaults (this also rewrites
  // the defaults to the now-empty key-value store).
  useReminders.setState(DEFAULT_REMINDERS);
  useUnits.setState({ units: 'metric' });
  useFeedbackSettings.setState({ soundOn: true, hapticsOn: true });
  useTelemetry.setState({ ...DEFAULT_TELEMETRY }); // also stops usage stats and forgets their id
  useOnboarding.getState().reset();
  useSteps.setState({ mode: 'phone', connected: false, lastReadAt: null, problem: null, busy: false });
  // A reschedule started by the store resets above (or by a data change just before) may still be
  // queued; cancel once more behind it.
  await cancelAllReminders();
}
