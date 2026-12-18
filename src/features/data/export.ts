import { asc, eq } from 'drizzle-orm';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { activities, activityPoints, calorieLogs, dailySteps, db, goals, profiles, waterLogs, weightLogs } from '@/lib/db';
import { track } from '@/lib/telemetry';
import { dayKey } from '@/lib/time';

/**
 * "Export my data" (PDF 11: users can take their data with them). Everything comes from SQLite on
 * this phone. Deleted rows and the device-only sync flag are left out. Files are written to the
 * cache folder and handed to the share sheet (save to Files, Drive, email…).
 */

const strip = <T extends { dirty?: unknown; deleted?: unknown }>(rows: T[]) =>
  rows.filter((r) => !r.deleted).map(({ dirty: _d, deleted: _x, ...rest }) => rest);

/** Everything as one JSON document. Walk routes include their GPS points. */
export function buildExportJson() {
  const walks = strip(db.select().from(activities).all()).map((a) => ({
    ...a,
    points: db
      .select({ t: activityPoints.recordedAt, lat: activityPoints.lat, lng: activityPoints.lng, alt: activityPoints.altM, accuracy: activityPoints.accuracyM })
      .from(activityPoints)
      .where(eq(activityPoints.activityId, a.id))
      .orderBy(asc(activityPoints.seq))
      .all(),
  }));
  return {
    app: 'Healthy',
    format: 1,
    exportedAt: new Date().toISOString(),
    note: 'Times are milliseconds since 1970 (UTC). Days are YYYY-MM-DD in your local time. Weights in kg, distances in metres, water in ml.',
    profile: strip(db.select().from(profiles).all())[0] ?? null,
    goals: strip(db.select().from(goals).all()),
    dailySteps: strip(db.select().from(dailySteps).all()),
    water: strip(db.select().from(waterLogs).all()),
    weight: strip(db.select().from(weightLogs).all()),
    food: strip(db.select().from(calorieLogs).all()),
    walks,
  };
}

export type CsvKind = 'steps' | 'weight' | 'water' | 'food' | 'walks';

const iso = (t: number | null | undefined) => (t == null ? '' : new Date(t).toISOString());

function csvCell(v: unknown): string {
  if (v == null) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(header: string[], rows: unknown[][]) {
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** One table as CSV, opened fine by Excel, Numbers and Google Sheets. Metric units. */
export function buildCsv(kind: CsvKind): string {
  switch (kind) {
    case 'steps':
      return toCsv(
        ['day', 'steps', 'source'],
        strip(db.select().from(dailySteps).all())
          .sort((a, b) => a.day.localeCompare(b.day))
          .map((r) => [r.day, r.steps, r.source]),
      );
    case 'weight':
      return toCsv(
        ['logged_at', 'weight_kg', 'body_fat_pct'],
        strip(db.select().from(weightLogs).all())
          .sort((a, b) => a.loggedAt - b.loggedAt)
          .map((r) => [iso(r.loggedAt), r.weightKg, r.bodyFatPct]),
      );
    case 'water':
      return toCsv(
        ['logged_at', 'amount_ml'],
        strip(db.select().from(waterLogs).all())
          .sort((a, b) => a.loggedAt - b.loggedAt)
          .map((r) => [iso(r.loggedAt), r.amountMl]),
      );
    case 'food':
      return toCsv(
        ['logged_at', 'kcal', 'meal', 'note'],
        strip(db.select().from(calorieLogs).all())
          .sort((a, b) => a.loggedAt - b.loggedAt)
          .map((r) => [iso(r.loggedAt), r.kcal, r.meal, r.note]),
      );
    case 'walks':
      return toCsv(
        ['started_at', 'ended_at', 'type', 'title', 'distance_m', 'moving_sec', 'avg_pace_s_per_km', 'steps', 'kcal', 'elevation_gain_m', 'route_polyline'],
        strip(db.select().from(activities).all())
          .sort((a, b) => a.startedAt - b.startedAt)
          .map((r) => [iso(r.startedAt), iso(r.endedAt), r.type, r.title, r.distanceM != null ? Math.round(r.distanceM) : null, r.movingSec, r.avgPaceSKm, r.steps, r.kcal, r.elevGainM, r.polyline]),
      );
  }
}

async function share(name: string, text: string, mimeType: string, UTI: string) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(text);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device');
  await Sharing.shareAsync(file.uri, { mimeType, UTI, dialogTitle: 'Export my Healthy data' });
}

export async function shareJsonExport() {
  track('data_exported', { kind: 'json' });
  await share(`healthy-export-${dayKey()}.json`, JSON.stringify(buildExportJson(), null, 2), 'application/json', 'public.json');
}

export async function shareCsvExport(kind: CsvKind) {
  track('data_exported', { kind });
  await share(`healthy-${kind}-${dayKey()}.csv`, buildCsv(kind), 'text/csv', 'public.comma-separated-values-text');
}
