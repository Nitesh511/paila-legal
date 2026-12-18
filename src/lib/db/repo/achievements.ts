import { eq, sql } from 'drizzle-orm';

import { db } from '../client';
import { touched } from '../ids';
import { achievements } from '../schema';

/** Earned badge codes with the time they were earned. */
export function listAchievements(): Record<string, number> {
  const rows = db.select({ code: achievements.code, earnedAt: achievements.earnedAt }).from(achievements).where(eq(achievements.deleted, false)).all();
  return Object.fromEntries(rows.map((r) => [r.code, r.earnedAt]));
}

/** Saves newly earned badges (existing ones are left as they are). Returns the codes added. */
export function awardAchievements(codes: string[]): string[] {
  const have = listAchievements();
  const fresh = codes.filter((c) => !(c in have));
  if (!fresh.length) return [];
  const now = Date.now();
  db.transaction((tx) => {
    for (const code of fresh) {
      tx.insert(achievements)
        .values({ code, earnedAt: now, ...touched() })
        .onConflictDoUpdate({ target: achievements.code, set: { deleted: false, earnedAt: now, ...touched() } })
        .run();
    }
  });
  return fresh;
}

/** Numbers the walk badges need, in one query. */
export function walkTotals(): { walks: number; longestM: number; totalM: number } {
  const r = db.get<{ n: number; longest: number | null; total: number | null }>(
    sql`SELECT count(*) AS n, max(distance_m) AS longest, sum(distance_m) AS total FROM activities WHERE deleted = 0`,
  );
  return { walks: r?.n ?? 0, longestM: r?.longest ?? 0, totalM: r?.total ?? 0 };
}

/** Most water logged on one local day (ml). */
export function bestWaterDay(): number {
  const r = db.get<{ best: number | null }>(
    sql`SELECT max(t) AS best FROM (SELECT sum(amount_ml) AS t FROM water_logs WHERE deleted = 0 GROUP BY date(logged_at / 1000, 'unixepoch', 'localtime'))`,
  );
  return r?.best ?? 0;
}
