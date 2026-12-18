import { and, asc, desc, eq } from 'drizzle-orm';

import { db } from '../client';
import { touched } from '../ids';
import { activities, activityPoints, type Activity } from '../schema';

export type NewActivityPoint = {
  recordedAt: number;
  lat: number;
  lng: number;
  altM: number | null;
  accuracyM: number | null;
  speedMps: number | null;
};

export type NewActivity = Omit<Activity, 'createdAt' | 'updatedAt' | 'deleted' | 'dirty' | 'visibility' | 'title' | 'type'> & {
  type?: Activity['type'];
  title?: string | null;
};

/** Saves a finished walk and its route points in one transaction (called once, when the user taps Save). */
export function saveActivity(a: NewActivity, points: NewActivityPoint[]): void {
  db.transaction((tx) => {
    tx.insert(activities)
      .values({ ...a, type: a.type ?? 'walk', createdAt: Date.now(), ...touched() })
      .run();
    // chunked: SQLite limits the number of bound values per statement
    for (let i = 0; i < points.length; i += 400) {
      tx.insert(activityPoints)
        .values(points.slice(i, i + 400).map((p, j) => ({ activityId: a.id, seq: i + j, ...p })))
        .run();
    }
  });
}

export function getActivity(id: string): Activity | undefined {
  return db.select().from(activities).where(and(eq(activities.id, id), eq(activities.deleted, false))).get();
}

/** Newest first. */
export function listActivities(limit = 50): Activity[] {
  return db.select().from(activities).where(eq(activities.deleted, false)).orderBy(desc(activities.startedAt)).limit(limit).all();
}

export function lastActivity(): Activity | undefined {
  return listActivities(1)[0];
}

/** Soft delete (synced later). The points go when the row is finally removed. */
export function deleteActivity(id: string): void {
  db.update(activities).set({ deleted: true, ...touched() }).where(eq(activities.id, id)).run();
}

/** Route points of a walk in recorded order (for the map, splits and elevation). */
export function getActivityPoints(id: string) {
  return db
    .select({ t: activityPoints.recordedAt, lat: activityPoints.lat, lng: activityPoints.lng, alt: activityPoints.altM })
    .from(activityPoints)
    .where(eq(activityPoints.activityId, id))
    .orderBy(asc(activityPoints.seq))
    .all();
}
