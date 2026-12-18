-- Healthy: cloud backup copy of the phone's SQLite database (PDF sections 4, 6 and 10.3).
--
-- The phone is the source of truth. These tables mirror src/lib/db/schema.ts column for column
-- (same names, same types: times are epoch milliseconds as bigint, days are `date`), so the sync
-- engine can push and pull rows without converting them. Differences from SQLite:
--   * every table has user_id = the Supabase anonymous user (auth.uid()), forced by a trigger;
--   * server_updated_at (set by a trigger) is what pull_changes() filters on;
--   * no `dirty` column (device only).
-- Users sign in anonymously on their first Sync; no email, phone or password is ever stored.

-- ---------------------------------------------------------------------------------------------
-- Trigger functions
-- ---------------------------------------------------------------------------------------------

-- On every synced table: stamp the owner and the server time, and keep the newer copy.
-- * user_id always comes from the JWT, never from the client (PDF 10.3).
-- * Last-write-wins: an update carrying an older updated_at than the stored row is skipped, so a
--   stale phone can never overwrite newer data. Equal updated_at is applied (safe retries).
create or replace function public.sync_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.user_id := coalesce(auth.uid(), new.user_id);
  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id then
      raise exception 'row belongs to another user' using errcode = '42501';
    end if;
    if new.updated_at < old.updated_at then
      return null; -- older copy: keep the server row as it is
    end if;
  end if;
  new.server_updated_at := now();
  return new;
end
$$;

-- On activity_points (no sync columns: points are written once, together with their walk):
-- stamp the owner and make sure the parent walk is the caller's own.
create or replace function public.points_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.user_id := coalesce(auth.uid(), new.user_id);
  if not exists (
    select 1 from public.activities a where a.id = new.activity_id and a.user_id = new.user_id
  ) then
    raise exception 'activity % not found', new.activity_id using errcode = '23503';
  end if;
  return new;
end
$$;

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------

create table public.profiles (
  id                uuid primary key,                 -- guest UUID made on the phone
  user_id           uuid not null unique default auth.uid() references auth.users on delete cascade,
  username          text not null,                    -- e.g. 'Messi_10' (not unique: names repeat across players)
  name_theme        text not null check (name_theme in ('football', 'anime', 'classic')),
  avatar_id         text,                             -- bundled avatar, e.g. 'anime_07'
  avatar_path       text,                             -- own photo in the `avatars` bucket: '<user_id>/<file>.jpg'
  sex               text check (sex in ('male', 'female', 'other')),
  birth_date        date,
  height_cm         double precision,
  activity_level    text check (activity_level in ('sedentary', 'light', 'moderate', 'active')),
  units             text not null default 'metric' check (units in ('metric', 'imperial')),
  timezone          text,
  onboarded_at      bigint,
  created_at        bigint not null,
  updated_at        bigint not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

create table public.goals (
  id                uuid primary key,
  user_id           uuid not null default auth.uid() references auth.users on delete cascade,
  start_weight_kg   double precision not null,
  target_weight_kg  double precision not null,
  target_date       date not null,
  weekly_rate_kg    double precision not null,
  daily_kcal        integer not null,
  daily_water_ml    integer not null,
  daily_steps       integer not null,
  is_active         boolean not null default true,  -- one active goal is kept by the phone, not by an index:
  created_at        bigint not null,                -- a push batch may hold the new goal before the old one's switch-off
  updated_at        bigint not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

create table public.activities (
  id                uuid primary key,                 -- made on the phone (idempotent sync)
  user_id           uuid not null default auth.uid() references auth.users on delete cascade,
  type              text not null default 'walk' check (type in ('walk', 'run', 'hike')),
  started_at        bigint not null,
  ended_at          bigint,
  moving_sec        integer,
  distance_m        double precision,
  steps             integer,
  kcal              integer,
  avg_pace_s_km     integer,
  elev_gain_m       double precision,
  polyline          text,                             -- encoded, simplified route (Google polyline, precision 5)
  bbox              text,                             -- JSON [minLng, minLat, maxLng, maxLat]
  title             text,
  visibility        text not null default 'private' check (visibility in ('private', 'public')),
  created_at        bigint not null,
  updated_at        bigint not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

-- Raw GPS samples. Pushed once after their walk; read back with a plain select by activity_id.
create table public.activity_points (
  activity_id       uuid not null references public.activities on delete cascade,
  seq               integer not null,
  user_id           uuid not null default auth.uid() references auth.users on delete cascade,
  recorded_at       bigint not null,
  lat               double precision not null,
  lng               double precision not null,
  alt_m             double precision,
  accuracy_m        double precision,
  speed_mps         double precision,
  cum_steps         integer,
  primary key (activity_id, seq)
);

create table public.daily_steps (
  user_id           uuid not null default auth.uid() references auth.users on delete cascade,
  day               date not null,
  steps             integer not null check (steps >= 0),
  source            text not null check (source in ('healthkit', 'health_connect', 'app')),
  updated_at        bigint not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table public.water_logs (
  id                uuid primary key,
  user_id           uuid not null default auth.uid() references auth.users on delete cascade,
  amount_ml         integer not null,
  logged_at         bigint not null,
  updated_at        bigint not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

create table public.weight_logs (
  id                uuid primary key,
  user_id           uuid not null default auth.uid() references auth.users on delete cascade,
  weight_kg         double precision not null,
  body_fat_pct      double precision,
  logged_at         bigint not null,
  updated_at        bigint not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

create table public.calorie_logs (
  id                uuid primary key,
  user_id           uuid not null default auth.uid() references auth.users on delete cascade,
  kcal              integer not null,
  meal              text check (meal in ('breakfast', 'lunch', 'dinner', 'snack')),
  note              text,
  logged_at         bigint not null,
  updated_at        bigint not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now()
);

create table public.achievements (
  user_id           uuid not null default auth.uid() references auth.users on delete cascade,
  code              text not null,                    -- e.g. 'first_5k', 'streak_7'
  earned_at         bigint not null,
  updated_at        bigint not null,
  deleted           boolean not null default false,
  server_updated_at timestamptz not null default now(),
  primary key (user_id, code)
);

-- Indexes for pull_changes (user + server time) and for reading points / history.
create index goals_pull_idx         on public.goals (user_id, server_updated_at);
create index activities_pull_idx    on public.activities (user_id, server_updated_at);
create index activity_points_user_idx on public.activity_points (user_id);
create index daily_steps_pull_idx   on public.daily_steps (user_id, server_updated_at);
create index water_logs_pull_idx    on public.water_logs (user_id, server_updated_at);
create index weight_logs_pull_idx   on public.weight_logs (user_id, server_updated_at);
create index calorie_logs_pull_idx  on public.calorie_logs (user_id, server_updated_at);
create index achievements_pull_idx  on public.achievements (user_id, server_updated_at);

-- ---------------------------------------------------------------------------------------------
-- Triggers and row-level security (every table; anonymous users have a real auth.uid())
-- ---------------------------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'goals', 'activities', 'daily_steps', 'water_logs',
                           'weight_logs', 'calorie_logs', 'achievements']
  loop
    execute format('create trigger sync_touch before insert or update on public.%I
                    for each row execute function public.sync_touch()', t);
  end loop;

  foreach t in array array['profiles', 'goals', 'activities', 'activity_points', 'daily_steps',
                           'water_logs', 'weight_logs', 'calorie_logs', 'achievements']
  loop
    execute format('alter table public.%I enable row level security', t);
    -- Read, add and change own rows only. No delete policy: deletes are soft (deleted = true);
    -- rows are only removed together with the account (delete_my_account below).
    execute format('create policy "own rows: select" on public.%I for select to authenticated
                    using ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows: insert" on public.%I for insert to authenticated
                    with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "own rows: update" on public.%I for update to authenticated
                    using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke delete, truncate on public.%I from authenticated', t);
  end loop;
end
$$;

create trigger points_touch before insert or update on public.activity_points
  for each row execute function public.points_touch();

-- ---------------------------------------------------------------------------------------------
-- RPC: pull_changes(since)
-- ---------------------------------------------------------------------------------------------

-- Returns the caller's rows from every synced table with server_updated_at > since, as one JSON
-- object: { server_time, profiles: [...], goals: [...], ... }. Rows keep their column names and
-- server_updated_at (so the phone can move its cursor) and drop user_id. activity_points are not
-- included: the phone selects them by activity_id for the walks it receives.
-- Runs as the caller, so row-level security applies as well as the user_id filter.
create or replace function public.pull_changes(since timestamptz default '-infinity')
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'server_time', now(),
    'profiles',     (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.server_updated_at), '[]'::jsonb)
                       from public.profiles t     where t.user_id = auth.uid() and t.server_updated_at > since),
    'goals',        (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.server_updated_at), '[]'::jsonb)
                       from public.goals t        where t.user_id = auth.uid() and t.server_updated_at > since),
    'activities',   (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.server_updated_at), '[]'::jsonb)
                       from public.activities t   where t.user_id = auth.uid() and t.server_updated_at > since),
    'daily_steps',  (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.server_updated_at), '[]'::jsonb)
                       from public.daily_steps t  where t.user_id = auth.uid() and t.server_updated_at > since),
    'water_logs',   (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.server_updated_at), '[]'::jsonb)
                       from public.water_logs t   where t.user_id = auth.uid() and t.server_updated_at > since),
    'weight_logs',  (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.server_updated_at), '[]'::jsonb)
                       from public.weight_logs t  where t.user_id = auth.uid() and t.server_updated_at > since),
    'calorie_logs', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.server_updated_at), '[]'::jsonb)
                       from public.calorie_logs t where t.user_id = auth.uid() and t.server_updated_at > since),
    'achievements', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.server_updated_at), '[]'::jsonb)
                       from public.achievements t where t.user_id = auth.uid() and t.server_updated_at > since)
  )
$$;

revoke all on function public.pull_changes(timestamptz) from public, anon;
grant execute on function public.pull_changes(timestamptz) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- RPC: delete_my_account()  ("Delete my data", PDF 10.2)
-- ---------------------------------------------------------------------------------------------

-- Deletes the caller's anonymous user; every table cascades from auth.users. The phone removes
-- its photo from Storage first (Storage files must be deleted through the Storage API).
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Storage: own profile photos (private; uploaded only on sync)
-- ---------------------------------------------------------------------------------------------

-- Path: '<user_id>/<file>.jpg'. Photos are 256 px JPEGs on the phone, so 512 KB is plenty.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 524288, array['image/jpeg'])
on conflict (id) do nothing;

create policy "avatars: own folder select" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "avatars: own folder insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "avatars: own folder update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "avatars: own folder delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));
