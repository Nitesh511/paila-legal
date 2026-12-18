import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Local SQLite schema = source of truth (PDF section 6).
 * Times are epoch milliseconds (integer). Calendar days are 'YYYY-MM-DD' in the user's local time.
 *
 * Sync columns on every synced table (PDF 6.1):
 *   updated_at – set on every local change; last-write-wins on sync
 *   deleted    – soft delete, so deletes can be synced
 *   dirty      – 1 = changed since last sync (device only)
 */
const now = sql`(unixepoch('subsec') * 1000)`;

const syncColumns = {
  updatedAt: integer('updated_at').notNull().default(now),
  deleted: integer('deleted', { mode: 'boolean' }).notNull().default(false),
  dirty: integer('dirty', { mode: 'boolean' }).notNull().default(true),
};

export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(), // guest UUID made on the phone
  username: text('username').notNull(), // e.g. 'Messi_10'
  nameTheme: text('name_theme', { enum: ['football', 'anime', 'classic'] }).notNull(),
  avatarId: text('avatar_id'), // bundled avatar, e.g. 'anime_07'
  avatarUri: text('avatar_uri'), // own photo (local file)
  avatarPath: text('avatar_path'), // own photo in the cloud ('<supabase user id>/<file>.jpg'), set by sync
  sex: text('sex', { enum: ['male', 'female', 'other'] }),
  birthDate: text('birth_date'),
  heightCm: real('height_cm'),
  activityLevel: text('activity_level', { enum: ['sedentary', 'light', 'moderate', 'active'] }),
  units: text('units', { enum: ['metric', 'imperial'] }).notNull().default('metric'),
  timezone: text('timezone'),
  onboardedAt: integer('onboarded_at'), // null until the plan is saved
  createdAt: integer('created_at').notNull().default(now),
  ...syncColumns,
});

export const goals = sqliteTable(
  'goals',
  {
    id: text('id').primaryKey(),
    startWeightKg: real('start_weight_kg').notNull(),
    targetWeightKg: real('target_weight_kg').notNull(),
    targetDate: text('target_date').notNull(),
    weeklyRateKg: real('weekly_rate_kg').notNull(),
    dailyKcal: integer('daily_kcal').notNull(),
    dailyWaterMl: integer('daily_water_ml').notNull(),
    dailySteps: integer('daily_steps').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: integer('created_at').notNull().default(now),
    ...syncColumns,
  },
  (t) => [index('goals_active_idx').on(t.isActive)],
);

export const activities = sqliteTable(
  'activities',
  {
    id: text('id').primaryKey(),
    type: text('type', { enum: ['walk', 'run', 'hike'] }).notNull().default('walk'),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at'),
    movingSec: integer('moving_sec'),
    distanceM: real('distance_m'),
    steps: integer('steps'),
    kcal: integer('kcal'),
    avgPaceSKm: integer('avg_pace_s_km'),
    elevGainM: real('elev_gain_m'),
    polyline: text('polyline'), // encoded, simplified route
    bbox: text('bbox'), // JSON [minLng, minLat, maxLng, maxLat]
    title: text('title'),
    visibility: text('visibility', { enum: ['private', 'public'] }).notNull().default('private'),
    createdAt: integer('created_at').notNull().default(now),
    ...syncColumns,
  },
  (t) => [index('activities_started_idx').on(t.startedAt)],
);

/** Raw GPS samples. Synced together with their activity, so no sync columns of their own. */
export const activityPoints = sqliteTable(
  'activity_points',
  {
    activityId: text('activity_id')
      .notNull()
      .references(() => activities.id, { onDelete: 'cascade' }),
    seq: integer('seq').notNull(),
    recordedAt: integer('recorded_at').notNull(),
    lat: real('lat').notNull(),
    lng: real('lng').notNull(),
    altM: real('alt_m'),
    accuracyM: real('accuracy_m'),
    speedMps: real('speed_mps'),
    cumSteps: integer('cum_steps'),
  },
  (t) => [primaryKey({ columns: [t.activityId, t.seq] })],
);

/** One row per day; the OS step total for that day is the source. */
export const dailySteps = sqliteTable('daily_steps', {
  day: text('day').primaryKey(), // 'YYYY-MM-DD'
  steps: integer('steps').notNull(),
  source: text('source', { enum: ['healthkit', 'health_connect', 'app'] }).notNull(),
  ...syncColumns,
});

export const waterLogs = sqliteTable(
  'water_logs',
  {
    id: text('id').primaryKey(),
    amountMl: integer('amount_ml').notNull(),
    loggedAt: integer('logged_at').notNull().default(now),
    ...syncColumns,
  },
  (t) => [index('water_logged_idx').on(t.loggedAt)],
);

export const weightLogs = sqliteTable(
  'weight_logs',
  {
    id: text('id').primaryKey(),
    weightKg: real('weight_kg').notNull(),
    bodyFatPct: real('body_fat_pct'),
    loggedAt: integer('logged_at').notNull().default(now),
    ...syncColumns,
  },
  (t) => [index('weight_logged_idx').on(t.loggedAt)],
);

export const calorieLogs = sqliteTable(
  'calorie_logs',
  {
    id: text('id').primaryKey(),
    kcal: integer('kcal').notNull(),
    meal: text('meal', { enum: ['breakfast', 'lunch', 'dinner', 'snack'] }),
    note: text('note'),
    loggedAt: integer('logged_at').notNull().default(now),
    ...syncColumns,
  },
  (t) => [index('calorie_logged_idx').on(t.loggedAt)],
);

export const achievements = sqliteTable('achievements', {
  code: text('code').primaryKey(), // e.g. 'first_5k', 'streak_7'
  earnedAt: integer('earned_at').notNull().default(now),
  ...syncColumns,
});

/** Sync bookkeeping: last_pulled_at, last_synced_at, supabase_user_id (PDF 6.1). Device only. */
export const syncState = sqliteTable('sync_state', {
  key: text('key').primaryKey(),
  value: text('value'),
});

export type Profile = typeof profiles.$inferSelect;
export type Goal = typeof goals.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type WaterLog = typeof waterLogs.$inferSelect;
export type WeightLog = typeof weightLogs.$inferSelect;
export type CalorieLog = typeof calorieLogs.$inferSelect;
