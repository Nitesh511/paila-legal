import { and, asc, eq, gte, lte } from 'drizzle-orm';

import { db } from '../client';
import { dailySteps, weightLogs } from '../schema';

/** Step totals per day between two day keys (inclusive). Days without a row are missing, not 0. */
export function stepsBetween(from: string, to: string): Record<string, number> {
  const rows = db
    .select({ day: dailySteps.day, steps: dailySteps.steps })
    .from(dailySteps)
    .where(and(eq(dailySteps.deleted, false), gte(dailySteps.day, from), lte(dailySteps.day, to)))
    .all();
  const out: Record<string, number> = {};
  for (const r of rows) out[r.day] = r.steps;
  return out;
}

/** Weight logs since a time (epoch ms), oldest first. */
export function weightsSince(sinceMs = 0) {
  return db
    .select({ id: weightLogs.id, weightKg: weightLogs.weightKg, loggedAt: weightLogs.loggedAt })
    .from(weightLogs)
    .where(and(eq(weightLogs.deleted, false), gte(weightLogs.loggedAt, sinceMs)))
    .orderBy(asc(weightLogs.loggedAt))
    .all();
}
