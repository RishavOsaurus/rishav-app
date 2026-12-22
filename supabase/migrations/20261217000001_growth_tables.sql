-- The Rishav App · Phase 2b · cloud backup of goals, habits and resolutions
-- goals, milestones, habits, habit_logs, resolutions and resolution_habits:
-- the same columns as on the phone, plus user_id. Each row is locked to its
-- owner with Row Level Security, and every link stays within one owner (a
-- two-column link on (parent id, user_id), as for tasks since 20261216000002).
--
-- The phone is the source of truth: it writes every row whole (insert or
-- update by id) and sets created_at / updated_at itself. Deleting is a soft
-- delete (deleted_at set), so there are no delete permissions at all.
--
-- Runs as one transaction: if anything fails, nothing is changed.
--
-- Down (manual, only if ever needed; deletes these tables and their data):
--   drop table if exists public.resolution_habits, public.resolutions, public.habit_logs,
--     public.habits, public.milestones, public.goals;

begin;

create table public.goals (
  id            uuid primary key,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 200),
  description   text check (description is null or char_length(description) <= 5000),
  timeframe     text not null check (timeframe in ('month', 'year', 'long')),
  -- "2026-12" for a month goal, "2026" for a year goal, null for long term.
  period        text check (period is null or period ~ '^[0-9]{4}(-[0-9]{2})?$'),
  start_date    date,
  target_date   date,
  target_count  integer check (target_count is null or target_count >= 1),
  current_count integer not null default 0 check (current_count >= 0),
  unit          text check (unit is null or char_length(unit) <= 20),
  status        text not null default 'active' check (status in ('active', 'achieved', 'dropped')),
  finished_at   timestamptz,
  position      double precision not null default 0,
  created_at    timestamptz not null,
  updated_at    timestamptz not null,
  deleted_at    timestamptz,
  unique (id, user_id)
);

create table public.milestones (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id    uuid not null,
  title      text not null check (char_length(title) between 1 and 200),
  done       smallint not null default 0 check (done in (0, 1)),
  position   double precision not null default 0,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  constraint milestones_goal_same_owner
    foreign key (goal_id, user_id) references public.goals (id, user_id)
);

create table public.habits (
  id            uuid primary key,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 100),
  description   text check (description is null or char_length(description) <= 2000),
  target        smallint not null default 1 check (target between 1 and 999),
  unit          text check (unit is null or char_length(unit) <= 20),
  -- The schedule and paused stretches as JSON text, exactly as the phone stores them.
  schedule      text not null check (char_length(schedule) <= 200),
  reminder_time text check (reminder_time is null or reminder_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  pauses        text not null default '[]' check (char_length(pauses) <= 20000),
  archived_at   timestamptz,
  position      double precision not null default 0,
  created_at    timestamptz not null,
  updated_at    timestamptz not null,
  deleted_at    timestamptz,
  unique (id, user_id)
);

create table public.habit_logs (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id   uuid not null,
  day        date not null,
  count      integer not null default 0 check (count between 0 and 9999),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  constraint habit_logs_habit_same_owner
    foreign key (habit_id, user_id) references public.habits (id, user_id)
);

create table public.resolutions (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  year        smallint not null check (year between 2000 and 2100),
  title       text not null check (char_length(title) between 1 and 200),
  description text check (description is null or char_length(description) <= 5000),
  -- Optional: a resolution without a goal has goal_id null, which isn't checked.
  goal_id     uuid,
  status      text not null default 'open' check (status in ('open', 'kept', 'not_kept')),
  position    double precision not null default 0,
  created_at  timestamptz not null,
  updated_at  timestamptz not null,
  deleted_at  timestamptz,
  unique (id, user_id),
  constraint resolutions_goal_same_owner
    foreign key (goal_id, user_id) references public.goals (id, user_id)
);

create table public.resolution_habits (
  id            uuid primary key,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  resolution_id uuid not null,
  habit_id      uuid not null,
  created_at    timestamptz not null,
  updated_at    timestamptz not null,
  deleted_at    timestamptz,
  constraint resolution_habits_resolution_same_owner
    foreign key (resolution_id, user_id) references public.resolutions (id, user_id),
  constraint resolution_habits_habit_same_owner
    foreign key (habit_id, user_id) references public.habits (id, user_id)
);

-- Every policy filters by user_id, and restore reads a table page by page.
create index goals_user_id on public.goals (user_id);
create index milestones_user_id on public.milestones (user_id);
create index milestones_goal_id on public.milestones (goal_id);
create index habits_user_id on public.habits (user_id);
create index habit_logs_user_id on public.habit_logs (user_id);
create index habit_logs_habit_id on public.habit_logs (habit_id);
create index resolutions_user_id on public.resolutions (user_id);
create index resolutions_goal_id on public.resolutions (goal_id);
create index resolution_habits_user_id on public.resolution_habits (user_id);
create index resolution_habits_resolution_id on public.resolution_habits (resolution_id);
create index resolution_habits_habit_id on public.resolution_habits (habit_id);

-- ---------------------------------------------------------------------------
-- Row Level Security: a signed-in user reads, adds and changes only their own
-- rows, and can't hand a row to someone else. No delete policies.
-- ---------------------------------------------------------------------------
alter table public.goals enable row level security;
alter table public.milestones enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.resolutions enable row level security;
alter table public.resolution_habits enable row level security;

create policy "goals: owner can read" on public.goals for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "goals: owner can insert" on public.goals for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "goals: owner can update" on public.goals for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "milestones: owner can read" on public.milestones for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "milestones: owner can insert" on public.milestones for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "milestones: owner can update" on public.milestones for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "habits: owner can read" on public.habits for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "habits: owner can insert" on public.habits for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "habits: owner can update" on public.habits for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "habit_logs: owner can read" on public.habit_logs for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "habit_logs: owner can insert" on public.habit_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "habit_logs: owner can update" on public.habit_logs for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "resolutions: owner can read" on public.resolutions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "resolutions: owner can insert" on public.resolutions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "resolutions: owner can update" on public.resolutions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "resolution_habits: owner can read" on public.resolution_habits for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "resolution_habits: owner can insert" on public.resolution_habits for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "resolution_habits: owner can update" on public.resolution_habits for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Signed-out visitors (anon) get nothing; signed-in users get exactly
-- read/insert/update, and RLS narrows that to their own rows.
revoke all on public.goals, public.milestones, public.habits, public.habit_logs,
  public.resolutions, public.resolution_habits from anon, authenticated;
grant select, insert, update on public.goals, public.milestones, public.habits, public.habit_logs,
  public.resolutions, public.resolution_habits to authenticated;

commit;
