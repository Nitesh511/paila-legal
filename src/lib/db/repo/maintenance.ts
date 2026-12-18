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
 * Marks every row as changed, so the next sync pushes everything (used when the phone starts again
 * with a new cloud user, e.g. after its sign-in was lost).
 */
export function markAllDirty() {
  sqlite.withTransactionSync(() => {
    for (const name of Object.keys(SYNCED)) sqlite.execSync(`UPDATE ${name} SET dirty = 1;`);
  });
}

/**
 * Device-only sync bookkeeping (PDF 6.1): 'supabase_user_id', 'last_pulled_at', 'last_synced_at';
 * move to a new phone: 'transfer_pending' (a code was made here), 'moved_at' (this phone's player
 * moved away; it no longer syncs).
 */
export type SyncKey = 'supabase_user_id' | 'last_pulled_at' | 'last_synced_at' | 'transfer_pending' | 'moved_at';

export function getSyncValue(key: SyncKey): string | null {
  return db.select().from(s.syncState).where(eq(s.syncState.key, key)).get()?.value ?? null;
}

export function setSyncValue(key: SyncKey, value: string | null) {
  if (value == null) db.delete(s.syncState).where(eq(s.syncState.key, key)).run();
  else db.insert(s.syncState).values({ key, value }).onConflictDoUpdate({ target: s.syncState.key, set: { value } }).run();
}

/**
 * Deletes every row on this phone ("Delete my data") and the small settings store,
 * so the app behaves like a fresh install (intro shows again). The cloud copy is deleted first by
 * deleteRemoteAccount (src/lib/sync).
 */
export function wipeLocalData() {
  Storage.clearSync();
  sqlite.withTransactionSync(() => {
    for (const name of ['activity_points', ...Object.keys(SYNCED), 'sync_state']) {
      sqlite.execSync(`DELETE FROM ${name};`);
    }
  });
}
