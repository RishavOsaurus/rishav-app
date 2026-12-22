-- The Rishav App · Phase 2a · cloud backup of tasks, projects and reminders
-- projects, tasks, subtasks and task_reminders: the same columns as on the
-- phone, plus user_id. Each row is locked to its owner with Row Level Security.
--
-- The phone is the source of truth: it writes every row whole (insert or
-- update by id) and sets created_at / updated_at itself. Deleting is a soft
-- delete (deleted_at set), so there are no delete permissions at all.
--
-- Runs as one transaction: if anything fails, nothing is changed.
--
-- Down (manual, only if ever needed; deletes these tables and their data):
--   drop table if exists public.task_reminders, public.subtasks, public.tasks, public.projects;

begin;

create table public.projects (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  start_date  date,
  target_date date,
  status      text not null default 'active' check (status in ('active', 'on_hold', 'done', 'archived')),
  created_at  timestamptz not null,
  updated_at  timestamptz not null,
  deleted_at  timestamptz
);

create table public.tasks (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id   uuid references public.projects (id),
  title        text not null check (char_length(title) between 1 and 200),
  description  text check (description is null or char_length(description) <= 5000),
  due_date     date,
  -- Local wall-clock time "HH:mm", kept as text so it round-trips exactly.
  due_time     text check (due_time is null or due_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  priority     smallint not null default 0 check (priority between 0 and 3),
  -- The repeat rule as JSON text, exactly as the phone stores it.
  recurrence   text check (recurrence is null or char_length(recurrence) <= 500),
  completed_at timestamptz,
  position     double precision not null default 0,
  created_at   timestamptz not null,
  updated_at   timestamptz not null,
  deleted_at   timestamptz,
  check (due_time is null or due_date is not null),
  check (recurrence is null or due_date is not null)
);

create table public.subtasks (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id    uuid not null references public.tasks (id),
  title      text not null check (char_length(title) between 1 and 200),
  done       smallint not null default 0 check (done in (0, 1)),
  position   double precision not null default 0,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz
);

create table public.task_reminders (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id    uuid not null references public.tasks (id),
  fire_at    timestamptz not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz
);

-- Every policy filters by user_id, and restore reads a table page by page.
create index projects_user_id on public.projects (user_id);
create index tasks_user_id on public.tasks (user_id);
create index tasks_project_id on public.tasks (project_id);
create index subtasks_user_id on public.subtasks (user_id);
create index subtasks_task_id on public.subtasks (task_id);
create index task_reminders_user_id on public.task_reminders (user_id);
create index task_reminders_task_id on public.task_reminders (task_id);

-- ---------------------------------------------------------------------------
-- Row Level Security: a signed-in user reads, adds and changes only their own
-- rows, and can't hand a row to someone else. No delete policies.
-- ---------------------------------------------------------------------------
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.subtasks enable row level security;
alter table public.task_reminders enable row level security;

create policy "projects: owner can read" on public.projects for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "projects: owner can insert" on public.projects for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "projects: owner can update" on public.projects for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "tasks: owner can read" on public.tasks for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "tasks: owner can insert" on public.tasks for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "tasks: owner can update" on public.tasks for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "subtasks: owner can read" on public.subtasks for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "subtasks: owner can insert" on public.subtasks for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "subtasks: owner can update" on public.subtasks for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "task_reminders: owner can read" on public.task_reminders for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "task_reminders: owner can insert" on public.task_reminders for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "task_reminders: owner can update" on public.task_reminders for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Signed-out visitors (anon) get nothing; signed-in users get exactly
-- read/insert/update, and RLS narrows that to their own rows.
revoke all on public.projects, public.tasks, public.subtasks, public.task_reminders from anon, authenticated;
grant select, insert, update on public.projects, public.tasks, public.subtasks, public.task_reminders to authenticated;

commit;
