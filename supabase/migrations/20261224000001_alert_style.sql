-- A reminder can ring like an alarm (specs/alarm-reminders).
--
-- alert_style: 'notification' (as before) or 'alarm', on task reminders,
-- habits and important dates. Every existing row becomes 'notification'.
--
-- important_dates.remind_time: the local time (HH:MM) its reminders arrive.
-- It was always 09:00, which stays the default.
--
-- Only adds columns; Row Level Security is unchanged.
-- Runs as one transaction: if anything fails, nothing is changed.
--
-- Down (manual, only if ever needed):
--   alter table public.task_reminders drop column alert_style;
--   alter table public.habits drop column alert_style;
--   alter table public.important_dates drop column alert_style;
--   alter table public.important_dates drop column remind_time;

begin;

alter table public.task_reminders
  add column alert_style text not null default 'notification' check (alert_style in ('notification', 'alarm'));
alter table public.habits
  add column alert_style text not null default 'notification' check (alert_style in ('notification', 'alarm'));
alter table public.important_dates
  add column alert_style text not null default 'notification' check (alert_style in ('notification', 'alarm')),
  add column remind_time text not null default '09:00' check (remind_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

commit;
