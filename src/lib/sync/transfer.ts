import { getProfile, getSyncValue, setSyncValue } from '@/lib/db';

import { syncNow } from './engine';
import { asSyncError, ensureSignedIn, getSupabase, SyncError } from './supabase';

/**
 * Move to a new phone (PDF 4 F). No sign-in token leaves the phone: the old phone makes a one-time
 * code (15 minutes), the new phone signs in as its own guest and redeems it, and the server moves
 * every row to the new phone's user (supabase/migrations/…_transfer.sql). The old phone then
 * stops syncing. Data never synced exists only on the old phone, so the code is made right after
 * a sync.
 */

export { formatCode, parseCode, qrValue, TRANSFER_MINUTES } from './transfer-code';

/** Old phone: back up everything, then make a code. */
export async function createTransferCode(): Promise<string> {
  await syncNow();
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('create_transfer');
  if (error || typeof data !== 'string') throw asSyncError(error, 'server', 'Could not make a code.');
  setSyncValue('transfer_pending', '1');
  return data;
}

export type TransferStatus = 'none' | 'pending' | 'expired' | 'claimed';

/** Old phone: has the new phone used the code? Marks this phone as moved when it has. */
export async function checkTransfer(): Promise<TransferStatus> {
  if (getSyncValue('moved_at')) return 'claimed';
  const sb = await getSupabase();
  const { data, error } = await sb.rpc('transfer_status');
  if (error) throw asSyncError(error);
  const status = data as TransferStatus;
  if (status === 'claimed') await markMoved();
  else if (status !== 'pending') setSyncValue('transfer_pending', null);
  return status;
}

/** This phone's player now lives on another phone: stop syncing (local data stays). */
async function markMoved() {
  setSyncValue('moved_at', String(Date.now()));
  setSyncValue('transfer_pending', null);
  try {
    const sb = await getSupabase();
    await sb.auth.signOut({ scope: 'local' });
  } catch {}
}

/**
 * New phone (no player yet): redeem the code, then download everything. Returns when the player
 * is on this phone.
 */
export async function receiveTransfer(code: string): Promise<void> {
  if (getProfile()) throw new SyncError('server', 'This phone already has a player.');
  await ensureSignedIn();
  const sb = await getSupabase();
  const { error } = await sb.rpc('claim_transfer', { code });
  if (error) throw asSyncError(error, 'server', 'Could not use this code.');
  await syncNow();
  if (!getProfile()) throw new SyncError('server', 'Nothing was found to move. Sync on your old phone, then make a new code.');
}
