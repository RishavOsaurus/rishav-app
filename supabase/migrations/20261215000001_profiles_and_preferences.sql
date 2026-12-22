-- The Rishav App · Phase 1 · cloud schema
-- profiles and user_preferences, each row locked to its owner with Row Level Security.
--
-- Runs as one transaction: if anything fails (e.g. a table named `profiles`
-- already exists), nothing is changed.
--
-- Down (manual, only if ever needed; deletes these tables and their data):
--   drop trigger if exists on_auth_user_created on auth.users;
--   drop function if exists public.handle_new_user();
--   drop table if exists public.user_preferences;
--   drop table if exists public.profiles;
--   drop function if exists public.set_updated_at();

begin;

-- ---------------------------------------------------------------------------
-- Shared: keep updated_at current on every update. Timestamps are timestamptz
-- (stored in UTC).
-- ---------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: one row per account, id = the auth user's id.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 80),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- user_preferences: settings that follow the owner across devices.
-- ---------------------------------------------------------------------------
create table public.user_preferences (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  theme      text not null default 'light' check (theme in ('light', 'dark', 'system')),
  currency   text not null default 'NPR' check (currency ~ '^[A-Z]{3}$'), -- ISO 4217
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger user_preferences_set_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: a signed-in user sees and changes only their own rows.
-- No delete policies: rows go away only when the account itself is deleted.
-- `(select auth.uid())` is evaluated once per query (Supabase's recommendation).
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;

create policy "profiles: owner can read"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "profiles: owner can insert"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);
create policy "profiles: owner can update"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "user_preferences: owner can read"
  on public.user_preferences for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "user_preferences: owner can insert"
  on public.user_preferences for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "user_preferences: owner can update"
  on public.user_preferences for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Table privileges: signed-out visitors (anon) get nothing at all; signed-in
-- users get exactly read/insert/update, and RLS narrows that to their rows.
revoke all on public.profiles, public.user_preferences from anon, authenticated;
grant select, insert, update on public.profiles, public.user_preferences to authenticated;

-- ---------------------------------------------------------------------------
-- New account → its profile and preferences rows are created automatically.
-- security definer: it runs as the table owner, because the new user has no
-- session yet when this fires. Nobody can call it directly.
-- ---------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts that already exist (if you created yours before running this).
insert into public.profiles (id)
  select id from auth.users
  on conflict (id) do nothing;
insert into public.user_preferences (user_id)
  select id from auth.users
  on conflict (user_id) do nothing;

commit;
