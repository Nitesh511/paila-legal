import { and, desc, eq, gte, lt } from 'drizzle-orm';

import { dayRange } from '../../time';
import { db } from '../client';
import { newId, touched } from '../ids';
import { calorieLogs, waterLogs, weightLogs, type CalorieLog } from '../schema';

/** Water, weight and food logs. Append-only, soft-deleted, so they never conflict on sync. */

export function addWater(amountMl: number, loggedAt = Date.now()) {
  const id = newId();
  db.insert(waterLogs).values({ id, amountMl, loggedAt, ...touched() }).run();
  return id;
}

export function addWeight(weightKg: number, loggedAt = Date.now(), bodyFatPct?: number) {
  const id = newId();
  db.insert(weightLogs).values({ id, weightKg, bodyFatPct, loggedAt, ...touched() }).run();
  return id;
}

export function addCalories(kcal: number, meal?: CalorieLog['meal'], note?: string, loggedAt = Date.now()) {
  const id = newId();
  db.insert(calorieLogs).values({ id, kcal, meal, note, loggedAt, ...touched() }).run();
  return id;
}

const tables = { water: waterLogs, weight: weightLogs, calories: calorieLogs } as const;

/** Soft delete (undo a log). The row stays until it has been synced. */
export function deleteLog(kind: keyof typeof tables, id: string) {
  const t = tables[kind];
  db.update(t).set({ deleted: true, ...touched() }).where(eq(t.id, id)).run();
}

/** Logs of one kind for a local day, newest first. */
export function logsForDay(kind: keyof typeof tables, day: string) {
  const t = tables[kind];
  const [start, end] = dayRange(day);
  return db
    .select()
    .from(t)
    .where(and(eq(t.deleted, false), gte(t.loggedAt, start), lt(t.loggedAt, end)))
    .orderBy(desc(t.loggedAt))
    .all();
}

/** Most recent weights, oldest first (for the sparkline). */
export function recentWeights(limit = 14) {
  return db
    .select({ id: weightLogs.id, weightKg: weightLogs.weightKg, loggedAt: weightLogs.loggedAt })
    .from(weightLogs)
    .where(eq(weightLogs.deleted, false))
    .orderBy(desc(weightLogs.loggedAt))
    .limit(limit)
    .all()
    .reverse();
}
