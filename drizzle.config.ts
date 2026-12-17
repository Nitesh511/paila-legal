import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  driver: 'expo', // generates migrations.js that the app bundles
  schema: './src/lib/db/schema.ts',
  out: './src/lib/db/migrations',
});
