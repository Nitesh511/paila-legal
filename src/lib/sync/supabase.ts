import { createClient, processLock, type SupabaseClient } from '@supabase/supabase-js';

import { getSyncValue, markAllDirty, setSyncValue } from '@/lib/db';

import { chunkedSecureStorage } from './secure-storage';

/**
 * Supabase for the optional Sync (PDF sections 4 and 6). Nothing here runs until the user taps
 * Sync: the app works fully offline without it.
 *
 * Set in apps/mobile/.env.local (see .env.example):
 *   EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
 *   EXPO_PUBLIC_SUPABASE_KEY=<publishable / anon key>   (safe in the app: row-level security protects the data)
 */
const URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';

/** True when this build has a Supabase project to sync with. */
export const syncConfigured = URL.length > 0 && KEY.length > 0;

export type SyncErrorCode = 'not-configured' | 'needs-new-build' | 'offline' | 'sign-in' | 'server' | 'moved';

export class SyncError extends Error {
  constructor(
    readonly code: SyncErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'SyncError';
  }
}

/** A failed fetch (no network, DNS, timeout) rather than an answer from the server. */
function isNetworkError(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e ?? '');
  return /network|fetch|timed? ?out|offline|internet/i.test(msg);
}

/** Any error (fetch, Supabase, ours) as a SyncError with a message fit to show. */
export function asSyncError(e: unknown, code: SyncErrorCode = 'server', fallback = 'Sync failed. Please try again.'): SyncError {
  if (e instanceof SyncError) return e;
  if (isNetworkError(e)) return new SyncError('offline', 'No internet connection. Try again when you are online.');
  const msg = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : '';
  return new SyncError(code, msg || fallback);
}

function fail(e: unknown, code: SyncErrorCode, fallback: string): never {
  throw asSyncError(e, code, fallback);
}

let client: SupabaseClient | null = null;

/** The Supabase client, made on first use. */
export async function getSupabase(): Promise<SupabaseClient> {
  if (client) return client;
  if (!syncConfigured) throw new SyncError('not-configured', 'Sync is not set up in this version of the app.');
  let SecureStore: typeof import('expo-secure-store');
  try {
    // Native module: loaded only here, so older development builds still start without it
    SecureStore = await import('expo-secure-store');
  } catch {
    throw new SyncError('needs-new-build', 'Sync needs the latest version of the app.');
  }
  client = createClient(URL, KEY, {
    auth: {
      storage: chunkedSecureStorage(SecureStore),
      storageKey: 'healthy-auth',
      persistSession: true,
      // No refresh timer in the background: sync is on demand, and getSession() refreshes an
      // expired token when it is needed.
      autoRefreshToken: false,
      detectSessionInUrl: false,
      lock: processLock,
    },
  });
  return client;
}

/**
 * The cloud user for this phone. The first Sync signs in anonymously (no email, phone or password)
 * and remembers the user id in the local sync_state table (PDF 4 E).
 *
 * A saved session that does not belong to this database (the app was reinstalled – iOS keeps the
 * keychain – or the data was wiped) is dropped and a new user made. If this phone had synced but
 * its session is gone, the new user starts empty, so every row is marked to be pushed again.
 */
export async function ensureSignedIn(): Promise<string> {
  if (getSyncValue('moved_at')) throw new SyncError('moved', 'Your player moved to another phone. This phone no longer backs up.');
  const sb = await getSupabase();
  const known = getSyncValue('supabase_user_id');
  try {
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    const session = data.session;
    if (session && session.user.id === known) return session.user.id;
    if (session) await sb.auth.signOut({ scope: 'local' });

    const res = await sb.auth.signInAnonymously();
    if (res.error || !res.data.user) throw res.error ?? new Error('No user returned');
    const uid = res.data.user.id;
    if (known) {
      markAllDirty();
      setSyncValue('last_pulled_at', null);
    }
    setSyncValue('supabase_user_id', uid);
    return uid;
  } catch (e) {
    fail(e, 'sign-in', 'Could not sign in to sync.');
  }
}

/** Server rows as pull_changes returns them: column names as in SQL, plus server_updated_at. */
export type RemoteRow = Record<string, unknown> & { server_updated_at: string };

export type PullResult = {
  server_time: string;
  profiles: RemoteRow[];
  goals: RemoteRow[];
  activities: RemoteRow[];
  daily_steps: RemoteRow[];
  water_logs: RemoteRow[];
  weight_logs: RemoteRow[];
  calorie_logs: RemoteRow[];
  achievements: RemoteRow[];
};

/** The caller's rows changed on the server after `since` (ISO time; omit for everything). */
export async function pullChanges(since?: string | null): Promise<PullResult> {
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('pull_changes', since ? { since } : {});
  if (error) fail(error, 'server', 'Could not download changes.');
  return data as PullResult;
}

/**
 * "Delete my data": removes the cloud copy (own photos, then the anonymous user, which deletes
 * every row) and forgets the session. Does nothing if this phone never synced. Throws when the
 * cloud copy could not be deleted (e.g. offline), so the caller can stop before wiping the phone.
 */
export async function deleteRemoteAccount(): Promise<void> {
  if (!getSyncValue('supabase_user_id')) return; // never synced: nothing in the cloud
  if (getSyncValue('moved_at')) return; // the backup belongs to the new phone now
  const sb = await getSupabase();
  try {
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    const uid = data.session?.user.id;
    if (!uid) return; // session lost: the account can no longer be reached from this phone

    const photos = await sb.storage.from('avatars').list(uid);
    if (photos.error) throw photos.error;
    if (photos.data.length) {
      const removed = await sb.storage.from('avatars').remove(photos.data.map((f) => `${uid}/${f.name}`));
      if (removed.error) throw removed.error;
    }
    const { error: rpcError } = await sb.rpc('delete_my_account');
    if (rpcError) throw rpcError;
    await sb.auth.signOut({ scope: 'local' });
  } catch (e) {
    fail(e, 'server', 'Could not delete your backup.');
  }
}
