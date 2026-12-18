-- Move to a new phone (PDF 4 F, Step 16).
--
-- No session token ever leaves a phone. The old phone asks for a short one-time code
-- (create_transfer). The new phone signs in as a fresh anonymous user and redeems the code
-- (claim_transfer), which moves every row of the old user to the new one. The old phone sees the
-- code was used (transfer_status) and stops syncing. Codes expire after 15 minutes, can be used
-- once, and are stored only as a SHA-256 hash.

create table public.transfers (
  code_hash   text primary key,
  user_id     uuid not null references auth.users on delete cascade,  -- the old phone's user
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  claimed_by  uuid,
  claimed_at  timestamptz
);
create index transfers_user_idx on public.transfers (user_id);

-- Only the functions below touch this table (no policies = no direct access through the API).
alter table public.transfers enable row level security;
revoke all on public.transfers from anon, authenticated;

-- sync_touch normally refuses to change a row's owner; claim_transfer turns that check off for its
-- own transaction only.
create or replace function public.sync_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.user_id := coalesce(auth.uid(), new.user_id);
  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id
       and coalesce(current_setting('healthy.moving', true), '') <> 'on' then
      raise exception 'row belongs to another user' using errcode = '42501';
    end if;
    if new.updated_at < old.updated_at then
      return null;
    end if;
  end if;
  new.server_updated_at := now();
  return new;
end
$$;

create or replace function public.transfer_hash(code text)
returns text
language sql
immutable
set search_path = ''
as $$
  -- Codes are case-insensitive; dashes and spaces typed by the user are ignored
  select encode(sha256(convert_to(upper(regexp_replace(code, '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex')
$$;

-- New code for the caller (any older code of theirs stops working). 10 characters from an
-- alphabet without look-alikes (no 0/O, 1/I/L): about 49 bits, plenty for a 15-minute code.
create or replace function public.create_transfer()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  code text := '';
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  for i in 0..9 loop
    code := code || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
  end loop;
  delete from public.transfers where user_id = uid;
  insert into public.transfers (code_hash, user_id, expires_at)
  values (public.transfer_hash(code), uid, now() + interval '15 minutes');
  return code;
end
$$;

-- For the old phone: 'none' | 'pending' | 'expired' | 'claimed' for its latest code.
create or replace function public.transfer_status()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select case
              when t.claimed_at is not null then 'claimed'
              when t.expires_at <= now() then 'expired'
              else 'pending'
            end
       from public.transfers t
      where t.user_id = auth.uid()
      order by t.created_at desc
      limit 1),
    'none')
$$;

-- For the new phone: moves everything from the code's owner to the caller. The caller must be a
-- user with no player yet (a fresh install). Returns the number of rows moved.
create or replace function public.claim_transfer(code text)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  t public.transfers;
  n integer := 0;
  c integer;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select * into t from public.transfers
   where code_hash = public.transfer_hash(code) and claimed_at is null and expires_at > now()
   for update;
  if not found then
    raise exception 'This code is not valid or has expired. Make a new one on your old phone.' using errcode = 'P0001';
  end if;
  if t.user_id = me then
    raise exception 'This code was made on this phone.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.profiles where user_id = me) then
    raise exception 'This phone already has a player.' using errcode = 'P0001';
  end if;

  perform set_config('healthy.moving', 'on', true);
  update public.profiles     set user_id = me where user_id = t.user_id; get diagnostics c = row_count; n := n + c;
  update public.goals        set user_id = me where user_id = t.user_id; get diagnostics c = row_count; n := n + c;
  update public.activities   set user_id = me where user_id = t.user_id; get diagnostics c = row_count; n := n + c;
  update public.activity_points set user_id = me where user_id = t.user_id;  -- after their walks
  update public.daily_steps  set user_id = me where user_id = t.user_id; get diagnostics c = row_count; n := n + c;
  update public.water_logs   set user_id = me where user_id = t.user_id; get diagnostics c = row_count; n := n + c;
  update public.weight_logs  set user_id = me where user_id = t.user_id; get diagnostics c = row_count; n := n + c;
  update public.calorie_logs set user_id = me where user_id = t.user_id; get diagnostics c = row_count; n := n + c;
  update public.achievements set user_id = me where user_id = t.user_id; get diagnostics c = row_count; n := n + c;
  perform set_config('healthy.moving', 'off', true);

  update public.transfers set claimed_by = me, claimed_at = now() where code_hash = t.code_hash;
  return n;
end
$$;

revoke all on function public.transfer_hash(text) from public, anon, authenticated;
revoke all on function public.create_transfer() from public, anon;
revoke all on function public.transfer_status() from public, anon;
revoke all on function public.claim_transfer(text) from public, anon;
grant execute on function public.create_transfer() to authenticated;
grant execute on function public.transfer_status() to authenticated;
grant execute on function public.claim_transfer(text) to authenticated;

-- The moved profile still points at the photo in the old user's folder; let its new owner read it
-- (the next sync uploads it again into the new folder).
create policy "avatars: read own profile photo" on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()) and p.avatar_path = name)
  );
