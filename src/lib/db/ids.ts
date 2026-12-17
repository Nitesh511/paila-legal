import { randomUUID } from 'expo-crypto';

/** UUID made on the phone: the same id is used in SQLite and Supabase, so sync upserts never duplicate. */
export const newId = () => randomUUID();

/** Columns to set on every local insert or update, so the row is picked up by the next sync. */
export const touched = () => ({ updatedAt: Date.now(), dirty: true });
