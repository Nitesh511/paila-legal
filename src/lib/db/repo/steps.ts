import { eq } from 'drizzle-orm';

import { db } from '../client';
import { touched } from '../ids';
import { dailySteps } from '../schema';

export type StepSourceId = 'healthkit' | 'health_connect' | 'app';

/**
 * Stores the OS step total for a day (one row per day, replaced on each read, so steps are never
 * counted twice). Skips the write when nothing changed, so refreshing does not mark rows dirty.
 * Returns true when the row was written.
 */
export function upsertDailySteps(day: string, steps: number, source: StepSourceId): boolean {
  const n = Math.max(0, Math.round(steps));
  const row = db.select({ steps: dailySteps.steps, source: dailySteps.source, deleted: dailySteps.deleted }).from(dailySteps).where(eq(dailySteps.day, day)).get();
  if (row && !row.deleted && row.steps === n && row.source === source) return false;
  db.insert(dailySteps)
    .values({ day, steps: n, source, ...touched() })
    .onConflictDoUpdate({ target: dailySteps.day, set: { steps: n, source, deleted: false, ...touched() } })
    .run();
  return true;
}
