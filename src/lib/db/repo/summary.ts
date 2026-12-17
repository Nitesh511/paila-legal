import { and, desc, eq, gte, lt, sql, type AnyColumn } from 'drizzle-orm';

import { dayRange } from '../../time';
import { db } from '../client';
import { activities, calorieLogs, dailySteps, waterLogs, weightLogs } from '../schema';

export type DaySummary = {
  day: string;
  steps: number;
  waterMl: number;
  kcalIn: number;
  kcalBurned: number; // from recorded walks
  latestWeightKg: number | null; // most recent weight up to the end of this day
};

/** Everything the Home dashboard needs for one day, all from SQLite (works offline). */
export function getDaySummary(day: string): DaySummary {
  const [start, end] = dayRange(day);
  const inDay = (col: AnyColumn) => and(gte(col, start), lt(col, end));

  const steps = db.select({ v: dailySteps.steps }).from(dailySteps).where(and(eq(dailySteps.day, day), eq(dailySteps.deleted, false))).get();
  const water = db
    .select({ v: sql<number>`coalesce(sum(${waterLogs.amountMl}), 0)` })
    .from(waterLogs)
    .where(and(eq(waterLogs.deleted, false), inDay(waterLogs.loggedAt)))
    .get();
  const kcalIn = db
    .select({ v: sql<number>`coalesce(sum(${calorieLogs.kcal}), 0)` })
    .from(calorieLogs)
    .where(and(eq(calorieLogs.deleted, false), inDay(calorieLogs.loggedAt)))
    .get();
  const burned = db
    .select({ v: sql<number>`coalesce(sum(${activities.kcal}), 0)` })
    .from(activities)
    .where(and(eq(activities.deleted, false), gte(activities.startedAt, start), lt(activities.startedAt, end)))
    .get();
  const weight = db
    .select({ v: weightLogs.weightKg })
    .from(weightLogs)
    .where(and(eq(weightLogs.deleted, false), lt(weightLogs.loggedAt, end)))
    .orderBy(desc(weightLogs.loggedAt))
    .limit(1)
    .get();

  return {
    day,
    steps: steps?.v ?? 0,
    waterMl: water?.v ?? 0,
    kcalIn: kcalIn?.v ?? 0,
    kcalBurned: burned?.v ?? 0,
    latestWeightKg: weight?.v ?? null,
  };
}
