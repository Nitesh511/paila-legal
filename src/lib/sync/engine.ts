import type { SupabaseClient } from '@supabase/supabase-js';
import { and, asc, eq, getTableColumns, sql, type SQL } from 'drizzle-orm';
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core';
import { Directory, File, Paths } from 'expo-file-system';
import { create } from 'zustand';

import { track } from '@/lib/telemetry';
import { activityPoints, db, getProfile, profiles, getSyncValue, setSyncValue, updateProfile } from '@/lib/db';

import { asSyncError, ensureSignedIn, getSupabase, pullChanges, SyncError, type PullResult, type SyncErrorCode } from './supabase';
import { pointToLocal, pointToRemote, remoteWins, SYNC_TABLES, toLocal, toRemote, type SyncTable } from './tables';

/**
 * Sync now (PDF 4 E and 6): sign in anonymously on first use, upload the profile photo if it
 * changed, (1) push every dirty row with an upsert on its key (safe to retry), (2) pull rows the
 * server changed since last_pulled_at, (3) mark pushed rows clean and save the sync time.
 *
 * Sync is the one writer that does not use touched(): rows it pulls or confirms are clean.
 */

const BATCH = 500;
/** PostgREST returns at most 1000 rows per request by default. */
const PAGE = 1000;
/**
 * Pull a little before the last pull: a row stamped by a transaction that committed just after
 * the previous pull started would otherwise be missed. Re-pulled rows are skipped by the merge.
 */
const PULL_OVERLAP_MS = 5 * 60_000;

export type SyncReport = { pushed: number; pulled: number };

type SyncStatus = { syncing: boolean; error: string | null; errorCode: SyncErrorCode | null };

/** Live state for the Sync button (not persisted). */
export const useSync = create<SyncStatus>(() => ({ syncing: false, error: null, errorCode: null }));

let running: Promise<SyncReport> | null = null;

/** Runs one sync; a second call while one runs gets the same result. Throws a SyncError. */
export function syncNow(): Promise<SyncReport> {
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}

async function run(): Promise<SyncReport> {
  useSync.setState({ syncing: true, error: null, errorCode: null });
  try {
    const sb = await getSupabase();
    const uid = await ensureSignedIn();
    if (getSyncValue('transfer_pending')) await checkMovedAway(sb);
    await uploadPhoto(sb, uid);
    const pushed = await push(sb);
    const pulled = await pull(sb);
    await downloadPhoto(sb);
    setSyncValue('last_synced_at', String(Date.now()));
    useSync.setState({ syncing: false });
    track('sync_done');
    return { pushed, pulled };
  } catch (e) {
    const err = asSyncError(e);
    useSync.setState({ syncing: false, error: err.message, errorCode: err.code });
    throw err;
  }
}

/**
 * A move code was made on this phone: if the new phone has used it, this phone must not push its
 * rows into the old (now empty) account. Same as transfer.ts checkTransfer, without the import
 * cycle.
 */
async function checkMovedAway(sb: SupabaseClient) {
  const { data } = check(await sb.rpc('transfer_status'));
  if (data === 'claimed') {
    setSyncValue('moved_at', String(Date.now()));
    setSyncValue('transfer_pending', null);
    await sb.auth.signOut({ scope: 'local' }).catch(() => {});
    throw new SyncError('moved', 'Your player moved to another phone. This phone no longer backs up.');
  }
  if (data !== 'pending') setSyncValue('transfer_pending', null);
}

/* ---------- helpers ---------- */

type Row = Record<string, unknown>;

function col(t: SyncTable, key: string): SQLiteColumn {
  return (getTableColumns(t.table) as Record<string, SQLiteColumn>)[key];
}

function whereKey(t: SyncTable, row: Row): SQL {
  return and(...t.key.map((k) => eq(col(t, k), row[k])))!;
}

function check<T extends { error: unknown }>(res: T): T {
  if (res.error) throw asSyncError(res.error);
  return res;
}

/* ---------- push ---------- */

async function push(sb: SupabaseClient): Promise<number> {
  let total = 0;
  for (const t of SYNC_TABLES) {
    const table = t.table as SQLiteTable;
    // Each round marks its rows clean, so the next select gets the following batch. A row edited
    // while it was being sent stays dirty and goes again (the cap stops a row that keeps changing).
    for (let round = 0; round < 200; round++) {
      const rows = db.select().from(table).where(eq(col(t, 'dirty'), true)).limit(BATCH).all() as Row[];
      if (!rows.length) break;
      check(await sb.from(t.name).upsert(rows.map((r) => toRemote(t, r)), { onConflict: t.onConflict }));
      if (t.name === 'activities') {
        await pushPoints(sb, rows.filter((r) => !r.deleted).map((r) => r.id as string));
      }
      markClean(t, rows);
      total += rows.length;
      if (rows.length < BATCH) break;
    }
  }
  return total;
}

/** A walk's GPS points go up with the walk (they never change, so existing ones are skipped). */
async function pushPoints(sb: SupabaseClient, activityIds: string[]) {
  for (const id of activityIds) {
    const pts = db.select().from(activityPoints).where(eq(activityPoints.activityId, id)).orderBy(asc(activityPoints.seq)).all();
    for (let i = 0; i < pts.length; i += BATCH) {
      check(
        await sb
          .from('activity_points')
          .upsert(pts.slice(i, i + BATCH).map(pointToRemote), { onConflict: 'activity_id,seq', ignoreDuplicates: true }),
      );
    }
  }
}

/** Clean only if the row was not changed again while it was being sent. */
function markClean(t: SyncTable, rows: Row[]) {
  db.transaction((tx) => {
    for (const r of rows) {
      tx.update(t.table as SQLiteTable)
        .set({ dirty: false } as never)
        .where(and(whereKey(t, r), eq(col(t, 'updatedAt'), r.updatedAt)))
        .run();
    }
  });
}

/* ---------- pull ---------- */

async function pull(sb: SupabaseClient): Promise<number> {
  const last = getSyncValue('last_pulled_at');
  const since = last ? new Date(Date.parse(last) - PULL_OVERLAP_MS).toISOString() : null;
  const res = await pullChanges(since);
  const changed = mergePulled(res);

  // Walks this phone has no points for (new here, or an earlier pull stopped half way)
  const walkIds = res.activities.filter((a) => !a.deleted).map((a) => a.id as string);
  const missing = walkIds.filter((id) => !db.select({ n: sql<number>`1` }).from(activityPoints).where(eq(activityPoints.activityId, id)).limit(1).get());
  if (missing.length) await pullPoints(sb, missing);

  // Only now: if anything above failed, the next sync pulls the same rows again
  setSyncValue('last_pulled_at', res.server_time);
  return changed;
}

/** Writes server rows that are newer than this phone's copy (or new here). Returns the count. */
export function mergePulled(res: PullResult): number {
  const localProfileId = getProfile()?.id;
  let changed = 0;
  db.transaction((tx) => {
    for (const t of SYNC_TABLES) {
      const table = t.table as SQLiteTable;
      for (const remote of res[t.name] ?? []) {
        // One player per phone: never mix in another profile (moving phones is Step 16's job)
        if (t.name === 'profiles' && localProfileId && remote.id !== localProfileId) continue;
        const values = toLocal(t, remote);
        const where = whereKey(t, values);
        const local = tx.select({ updatedAt: col(t, 'updatedAt') }).from(table).where(where).get() as { updatedAt: number } | undefined;
        if (!remoteWins(local, Number(remote.updated_at))) continue;
        if (local) tx.update(table).set({ ...values, dirty: false } as never).where(where).run();
        else tx.insert(table).values({ ...values, dirty: false } as never).run();
        changed++;
      }
    }
  });
  return changed;
}

async function pullPoints(sb: SupabaseClient, ids: string[]) {
  for (let i = 0; i < ids.length; i += 20) {
    const chunk = ids.slice(i, i + 20);
    for (let from = 0; ; from += PAGE) {
      const { data } = check(
        await sb
          .from('activity_points')
          .select('activity_id,seq,recorded_at,lat,lng,alt_m,accuracy_m,speed_mps,cum_steps')
          .in('activity_id', chunk)
          .order('activity_id')
          .order('seq')
          .range(from, from + PAGE - 1),
      );
      const rows = (data ?? []) as Row[];
      if (rows.length) {
        db.transaction((tx) => {
          for (const r of rows) tx.insert(activityPoints).values(pointToLocal(r)).onConflictDoNothing().run();
        });
      }
      if (rows.length < PAGE) break;
    }
  }
}

/* ---------- profile photo ---------- */

const fileName = (uriOrPath: string) => uriOrPath.split('/').pop() ?? uriOrPath;

/**
 * Own photo → Storage 'avatars/<uid>/<file>.jpg' when it is not there yet (new photo, or a new
 * cloud user). Changing or removing the photo clears avatarPath (welcome.tsx); the old file stays
 * in the user's folder until the account is deleted.
 */
async function uploadPhoto(sb: SupabaseClient, uid: string) {
  const p = getProfile();
  if (!p?.avatarUri) return;
  const path = `${uid}/${fileName(p.avatarUri)}`;
  if (p.avatarPath === path) return;
  const file = new File(p.avatarUri);
  if (!file.exists) return;
  check(await sb.storage.from('avatars').upload(path, await file.arrayBuffer(), { contentType: 'image/jpeg', upsert: true }));
  updateProfile(p.id, { avatarPath: path }); // dirty: the push that follows sends it
}

/** A profile pulled with a cloud photo this phone does not have yet (e.g. a new phone). */
async function downloadPhoto(sb: SupabaseClient) {
  const p = getProfile();
  if (!p?.avatarPath || p.avatarUri) return;
  const { data } = check(await sb.storage.from('avatars').createSignedUrl(p.avatarPath, 60));
  if (!data?.signedUrl) return;
  const dir = new Directory(Paths.document, 'avatars');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const dest = new File(dir, fileName(p.avatarPath));
  if (dest.exists) dest.delete();
  const saved = await File.downloadFileAsync(data.signedUrl, dest);
  // Not touched(): the profile itself did not change, so it must not be pushed again
  db.update(profiles).set({ avatarUri: saved.uri }).where(eq(profiles.id, p.id)).run();
}
