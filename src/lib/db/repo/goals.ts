import { and, eq } from 'drizzle-orm';

import { db } from '../client';
import { newId, touched } from '../ids';
import { goals, type Goal } from '../schema';

export function getActiveGoal(): Goal | undefined {
  return db.select().from(goals).where(and(eq(goals.isActive, true), eq(goals.deleted, false))).limit(1).get();
}

type NewGoal = Omit<Goal, 'id' | 'isActive' | 'createdAt' | 'updatedAt' | 'deleted' | 'dirty'>;

/** Saves a new plan and makes it the only active one. Old plans are kept as history. */
export function saveGoal(input: NewGoal): Goal {
  const id = newId();
  db.transaction((tx) => {
    tx.update(goals).set({ isActive: false, ...touched() }).where(eq(goals.isActive, true)).run();
    tx.insert(goals).values({ id, ...input, isActive: true, createdAt: Date.now(), ...touched() }).run();
  });
  return getActiveGoal()!;
}
