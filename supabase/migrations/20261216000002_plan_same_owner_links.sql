-- The Rishav App · Phase 2a · links stay within one owner
-- A task can only belong to a project of the same owner, and a step or a
-- reminder only to a task of the same owner. Before this, a row could point
-- at someone else's project or task if its id were known (ids are random
-- UUIDs, so this was hard to exploit and exposed no data, but now it's
-- impossible). Each link becomes a two-column link: (parent id, user_id).
--
-- Additive in effect: every existing row already links within one owner,
-- so nothing is changed or lost. Runs as one transaction.
--
-- Down (manual, only if ever needed): restore the single-column links:
--   alter table public.tasks drop constraint tasks_project_same_owner,
--     add constraint tasks_project_id_fkey foreign key (project_id) references public.projects (id);
--   alter table public.subtasks drop constraint subtasks_task_same_owner,
--     add constraint subtasks_task_id_fkey foreign key (task_id) references public.tasks (id);
--   alter table public.task_reminders drop constraint task_reminders_task_same_owner,
--     add constraint task_reminders_task_id_fkey foreign key (task_id) references public.tasks (id);
--   alter table public.projects drop constraint projects_id_user_id_key;
--   alter table public.tasks drop constraint tasks_id_user_id_key;

begin;

-- A two-column link needs a matching unique pair on the parent.
alter table public.projects add constraint projects_id_user_id_key unique (id, user_id);
alter table public.tasks add constraint tasks_id_user_id_key unique (id, user_id);

-- A task without a project (project_id null) is still allowed: a link with
-- a null column isn't checked.
alter table public.tasks
  drop constraint if exists tasks_project_id_fkey,
  add constraint tasks_project_same_owner
    foreign key (project_id, user_id) references public.projects (id, user_id);

alter table public.subtasks
  drop constraint if exists subtasks_task_id_fkey,
  add constraint subtasks_task_same_owner
    foreign key (task_id, user_id) references public.tasks (id, user_id);

alter table public.task_reminders
  drop constraint if exists task_reminders_task_id_fkey,
  add constraint task_reminders_task_same_owner
    foreign key (task_id, user_id) references public.tasks (id, user_id);

commit;
