-- The Rishav App · Phase 2c · cloud backup of people and their important dates
-- people and important_dates: the same columns as on the phone, plus user_id.
-- Each row is locked to its owner with Row Level Security, and a date can only
-- belong to its owner's person (a two-column link on (person id, user_id), as
-- for tasks and habits).
--
-- The phone is the source of truth: it writes every row whole (insert or
-- update by id) and sets created_at / updated_at itself. Deleting is a soft
-- delete (deleted_at set), so there are no delete permissions at all.
--
-- Runs as one transaction: if anything fails, nothing is changed.
--
-- Down (manual, only if ever needed; deletes these tables and their data):
--   drop table if exists public.important_dates, public.people;

begin;

create table public.people (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 100),
  relationship text check (relationship is null or char_length(relationship) <= 50),
  category     text not null default 'other' check (category in ('family', 'friends', 'work', 'other')),
  phone        text check (phone is null or char_length(phone) <= 40),
  email        text check (email is null or char_length(email) <= 254),
  notes        text check (notes is null or char_length(notes) <= 5000),
  -- The last day the owner was in touch (a calendar date on the phone).
  last_contact date,
  remind       smallint not null default 1 check (remind in (0, 1)),
  created_at   timestamptz not null,
  updated_at   timestamptz not null,
  deleted_at   timestamptz,
  unique (id, user_id)
);

create table public.important_dates (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  person_id  uuid not null,
  kind       text not null check (kind in ('birthday', 'anniversary', 'custom')),
  label      text check (label is null or char_length(label) between 1 and 60),
  -- A yearly date as numbers, never an instant, so time zones can't move it.
  month      smallint not null check (month between 1 and 12),
  day        smallint not null check (day between 1 and 31),
  year       smallint check (year is null or year >= 1900),
  remind     smallint not null default 1 check (remind in (0, 1)),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  constraint important_dates_person_same_owner
    foreign key (person_id, user_id) references public.people (id, user_id)
);

-- Every policy filters by user_id, and restore reads a table page by page.
create index people_user_id on public.people (user_id);
create index important_dates_user_id on public.important_dates (user_id);
create index important_dates_person_id on public.important_dates (person_id);

-- ---------------------------------------------------------------------------
-- Row Level Security: a signed-in user reads, adds and changes only their own
-- rows, and can't hand a row to someone else. No delete policies.
-- ---------------------------------------------------------------------------
alter table public.people enable row level security;
alter table public.important_dates enable row level security;

create policy "people: owner can read" on public.people for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "people: owner can insert" on public.people for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "people: owner can update" on public.people for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "important_dates: owner can read" on public.important_dates for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "important_dates: owner can insert" on public.important_dates for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "important_dates: owner can update" on public.important_dates for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Signed-out visitors (anon) get nothing; signed-in users get exactly
-- read/insert/update, and RLS narrows that to their own rows.
revoke all on public.people, public.important_dates from anon, authenticated;
grant select, insert, update on public.people, public.important_dates to authenticated;

commit;
