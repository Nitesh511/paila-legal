# Supabase (cloud backup for Sync)

The phone's SQLite database is the source of truth. Supabase only keeps a backup copy, for users who tap **Sync now**.

- `migrations/20261218000000_init.sql` holds the full schema. `20261218010000_grants.sql` gives signed-in users table access, which newer projects no longer grant automatically.
  - The tables mirror `src/lib/db/schema.ts`: same column names, times as epoch-ms `bigint`. Each table adds `user_id` and `server_updated_at`.
  - Row-level security is on every table.
  - Triggers set the owner from the JWT and apply last-write-wins on `updated_at`.
  - RPC `pull_changes(since)` returns the caller's changed rows.
  - RPC `delete_my_account()` removes the anonymous user, and every row with it.
  - Private `avatars` storage bucket; each user's folder is named by their user id.

## Set up a project (once)

1. Create a free project at supabase.com.
2. **Authentication → Sign In / Providers**: turn on **Allow anonymous sign-ins**. Optional: turn on CAPTCHA protection (Cloudflare Turnstile).
3. Apply the schema.
   - Either:
     ```bash
     npx supabase login
     npx supabase link --project-ref <ref>
     npx supabase db push
     ```
   - Or paste each file in `migrations/` into the dashboard's SQL editor and run them in name order.
4. Copy `.env.example` to `.env.local` and fill in the URL and publishable (anon) key from **Project Settings → API**.
5. Restart `npx expo start`. For EAS builds, add the same two variables as EAS environment variables.

Never put the `service_role` / secret key in the app.

## Later (optional)

- pg_cron job to remove anonymous users with no data after 30 days (PDF 10.3).
- PostGIS route geometry. Routes are stored as encoded polylines for now, the same as on the phone.
