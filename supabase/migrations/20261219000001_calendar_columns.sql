-- Dates that remember their calendar (Nepali calendar, part 2).
--
-- important_dates.calendar: 'ad' or 'bs'. month/day/year are numbers in that
-- calendar, and BS months run up to 32 days, so day now allows 1-32.
-- goals.calendar and resolutions.calendar: a goal's period and a resolution's
-- year are in that calendar. Every existing row becomes 'ad'.
--
-- Only adds columns and widens one check; Row Level Security is unchanged.
-- Runs as one transaction: if anything fails, nothing is changed.
--
-- Down (manual, only if ever needed; BS rows would need converting first):
--   alter table public.important_dates drop column calendar;
--   alter table public.important_dates drop constraint important_dates_day_check;
--   alter table public.important_dates add constraint important_dates_day_check check (day between 1 and 31);
--   alter table public.goals drop column calendar;
--   alter table public.resolutions drop column calendar;

begin;

alter table public.important_dates
  add column calendar text not null default 'ad' check (calendar in ('ad', 'bs'));
alter table public.important_dates drop constraint important_dates_day_check;
alter table public.important_dates
  add constraint important_dates_day_check check (day between 1 and 32);

alter table public.goals
  add column calendar text not null default 'ad' check (calendar in ('ad', 'bs'));
alter table public.resolutions
  add column calendar text not null default 'ad' check (calendar in ('ad', 'bs'));

commit;
