import { getTableColumns } from 'drizzle-orm';
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core';

import * as s from '@/lib/db/schema';

/**
 * How each local table maps to its Supabase copy (supabase/migrations). Server columns have the
 * same names and types as SQLite, so a row converts by column name. Device-only columns are left
 * out; server-only columns (user_id, server_updated_at) are dropped when pulling.
 *
 * Order matters for push: activities before their points.
 */
export type SyncTable = {
  name: RemoteTableName;
  table: SQLiteTable;
  /** Local primary key column(s), by JS key. */
  key: string[];
  /** PostgREST on_conflict for the upsert (server primary key). */
  onConflict: string;
  /** JS keys never sent to the server. */
  localOnly?: string[];
};

export type RemoteTableName =
  | 'profiles'
  | 'goals'
  | 'activities'
  | 'daily_steps'
  | 'water_logs'
  | 'weight_logs'
  | 'calorie_logs'
  | 'achievements';

export const SYNC_TABLES: SyncTable[] = [
  { name: 'profiles', table: s.profiles, key: ['id'], onConflict: 'id', localOnly: ['avatarUri'] },
  { name: 'goals', table: s.goals, key: ['id'], onConflict: 'id' },
  { name: 'activities', table: s.activities, key: ['id'], onConflict: 'id' },
  { name: 'daily_steps', table: s.dailySteps, key: ['day'], onConflict: 'user_id,day' },
  { name: 'water_logs', table: s.waterLogs, key: ['id'], onConflict: 'id' },
  { name: 'weight_logs', table: s.weightLogs, key: ['id'], onConflict: 'id' },
  { name: 'calorie_logs', table: s.calorieLogs, key: ['id'], onConflict: 'id' },
  { name: 'achievements', table: s.achievements, key: ['code'], onConflict: 'user_id,code' },
];

/** Columns that exist only on the phone in every synced table. */
const DEVICE_ONLY = ['dirty'];

type Row = Record<string, unknown>;

function columns(table: SQLiteTable): [string, SQLiteColumn][] {
  return Object.entries(getTableColumns(table)) as [string, SQLiteColumn][];
}

/** A local row (Drizzle JS keys) → a server row (SQL column names). */
export function toRemote(t: Pick<SyncTable, 'table' | 'localOnly'>, row: Row): Row {
  const out: Row = {};
  for (const [key, col] of columns(t.table)) {
    if (DEVICE_ONLY.includes(key) || t.localOnly?.includes(key)) continue;
    if (key in row) out[col.name] = row[key] ?? null;
  }
  return out;
}

/** A server row (SQL column names) → local values (JS keys). Unknown server columns are ignored. */
export function toLocal(t: Pick<SyncTable, 'table' | 'localOnly'>, remote: Row): Row {
  const out: Row = {};
  for (const [key, col] of columns(t.table)) {
    if (DEVICE_ONLY.includes(key) || t.localOnly?.includes(key)) continue;
    if (col.name in remote) out[key] = remote[col.name] ?? null;
  }
  return out;
}

/** GPS points of a walk → server rows. */
export function pointToRemote(p: typeof s.activityPoints.$inferSelect): Row {
  return toRemote({ table: s.activityPoints }, p);
}

export function pointToLocal(remote: Row) {
  return toLocal({ table: s.activityPoints }, remote) as typeof s.activityPoints.$inferInsert;
}

/**
 * Pull merge rule (PDF 6.1, last-write-wins on updated_at): take the server copy when this phone
 * has no row, or an older one. A newer local row is kept (it is dirty and goes up on the next push).
 */
export function remoteWins(local: { updatedAt: number } | undefined, remoteUpdatedAt: number): boolean {
  return !local || local.updatedAt < remoteUpdatedAt;
}
