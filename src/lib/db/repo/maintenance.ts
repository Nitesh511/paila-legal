import { eq, sql } from 'drizzle-orm';
import Storage from 'expo-sqlite/kv-store';

import { db, sqlite } from '../client';
import * as s from '../schema';

const SYNCED = {
  profiles: s.profiles,
  goals: s.goals,
  activities: s.activities,
  daily_steps: s.dailySteps,
  water_logs: s.waterLogs,
  weight_logs: s.weightLogs,
  calorie_logs: s.calorieLogs,
  achievements: s.achievements,
} as const;

/** Rows changed since the last sync, per table ("12 items not backed up"). */
export function countUnsynced(): Record<keyof typeof SYNCED, number> {
  const out = {} as Record<keyof typeof SYNCED, number>;
  for (const [name, t] of Object.entries(SYNCED) as [keyof typeof SYNCED, (typeof SYNCED)[keyof typeof SYNCED]][]) {
    out[name] = db.select({ n: sql<number>`count(*)` }).from(t).where(eq(t.dirty, true)).get()?.n ?? 0;
  }
  return out;
}

/**
 * Deletes every row on this phone ("Delete my data") and the small settings store,
 * so the app behaves like a fresh install (intro shows again). Cloud deletion comes with sync (Step 15).
 */
export function wipeLocalData() {
  Storage.clearSync();
  sqlite.withTransactionSync(() => {
    for (const name of ['activity_points', ...Object.keys(SYNCED), 'sync_state']) {
      sqlite.execSync(`DELETE FROM ${name};`);
    }
  });
}
