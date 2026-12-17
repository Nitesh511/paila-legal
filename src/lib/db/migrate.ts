import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';

import { db } from './client';
import migrations from './migrations/migrations';

/** Applies pending migrations at start-up. After changing schema.ts run: npx drizzle-kit generate */
export function useDatabaseMigrations() {
  return useMigrations(db, migrations);
}
