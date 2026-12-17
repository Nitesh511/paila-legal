import { eq } from 'drizzle-orm';

import { db } from '../client';
import { newId, touched } from '../ids';
import { profiles, type Profile } from '../schema';

/** The single local guest profile, or undefined before first launch is finished. */
export function getProfile(): Profile | undefined {
  return db.select().from(profiles).where(eq(profiles.deleted, false)).limit(1).get();
}

export function createProfile(input: Pick<Profile, 'username' | 'nameTheme'> & Partial<Pick<Profile, 'avatarId' | 'avatarUri'>>) {
  const row = {
    id: newId(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    createdAt: Date.now(),
    ...input,
    ...touched(),
  };
  db.insert(profiles).values(row).run();
  return getProfile()!;
}

export function updateProfile(id: string, patch: Partial<Omit<Profile, 'id' | 'createdAt' | 'updatedAt' | 'dirty'>>) {
  db.update(profiles).set({ ...patch, ...touched() }).where(eq(profiles.id, id)).run();
}
