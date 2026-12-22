# Plan: Phase 2b — Goals, Resolutions and Habits

Spec: `specs/phase-2b-goals-habits/spec.md` · Intent: `intent/phase-2b-goals-habits.md` · 2026-12-16

## Context

2a gave the owner tasks, reminders and backup. 2b adds the longer-term layer:
- **habits** with schedules, ticks or counts, streaks, a 12-week heatmap, stats and an optional daily reminder
- **goals** (month, year or long term) measured by milestones and/or a number
- **yearly resolutions** linked to a goal and habits, plus a year review

Everything goes in the Plan tab (Habits and Goals pills) and on Home. It reuses 2a's patterns unchanged: repositories over `Db`, `saveAndQueue`, `usePlanWrite`, the uploader, restore and the notification reconciler. No new dependencies.

## Data model

Local migration 0003 (protected) and Supabase migration `20261217000001_growth_tables.sql` (protected; RLS, same-owner composite links as in `20261216000002`). The same columns on both sides; the cloud also has `user_id default auth.uid()`. Every table has `id`, `created_at`, `updated_at` and `deleted_at`.

| Table | Columns |
|---|---|
| `habits` | name, description, target (1 = simple tick; 2–999 = count), unit, schedule (JSON `{kind:'daily'}` · `{kind:'weekdays',days:[1..7]}` · `{kind:'per_week',times:1..7}`), reminder_time (`HH:mm` or null), pauses (JSON `[{from:'YYYY-MM-DD',to:'YYYY-MM-DD'\|null}]`), archived_at, position |
| `habit_logs` | habit_id, day (`YYYY-MM-DD`), count. Local unique index (habit_id, day); un-ticking sets count 0 (no delete), so one row per day |
| `goals` | title, description, timeframe (`month`/`year`/`long`), period (`2026-12`, `2026` or null), start_date, target_date, target_count, current_count, unit, status (`active`/`achieved`/`dropped`), finished_at, position |
| `milestones` | goal_id, title, done, position (mirrors `subtasks`) |
| `resolutions` | year, title, description, goal_id (nullable), status (`open`/`kept`/`not_kept`), position |
| `resolution_habits` | resolution_id, habit_id (a link table, so the cloud can enforce same-owner links) |

- `SYNCED_TABLES`, parents first: `…task_reminders, goals, milestones, habits, habit_logs, resolutions, resolution_habits`.
- `restore.ts` `INSTANT_COLUMNS` gains `finished_at` and `archived_at`.
- `cloudSummary` and the restore offer text also count habits and goals.
- `isLocalEmpty` needs no change (it already loops over `SYNCED_TABLES`).

## Architecture

New feature folder `src/features/growth/`, the same shape as `plan/`:
- `domain/` (pure, heavily tested):
  - `schedule.ts`: `isScheduled(habit, day)`, `isPaused(habit, day)`, week start (Monday)
  - `streaks.ts`: `currentStreak` / `bestStreak` by day, or by week for `per_week`; today and this week never break a streak; unscheduled and paused days are skipped
  - `stats.ts`: completion rate over a range, counting only scheduled, unpaused days up to today; the 12-week heatmap cells, each with a VoiceOver label
  - `goal-progress.ts`: milestones, count, or both averaged
  - `resolution-progress.ts`
  - `schema.ts`: Zod
  - `types.ts`
  - `log-window.ts`: today minus 7 to today
- `data/`: `habits-repo.ts` (CRUD, pause/resume closes or opens a pause range, archive), `habit-logs-repo.ts` (`setCount(habitId, day, count)` upsert, enforcing the 7-day window), `goals-repo.ts`, `milestones-repo.ts`, `resolutions-repo.ts`, `year-review.ts` (one read for the review screen). All writes go through `saveAndQueue`.
- `hooks/`: query keys under `['plan', 'growth', …]`, so 2a's `usePlanWrite` invalidation and `notifyLocalChange` cover them. Reuse `usePlanQuery` and `usePlanWrite` from `src/features/plan/hooks/use-plan.ts`.
- `components/`: habit-row (a tick circle or a − count + stepper, streak flame-free text "5-day streak"), heatmap (7×12 grid from tokens; done, partly done, missed and not-scheduled cells differ by fill and pattern, not colour alone), schedule-field, goal-card (ProgressBar), milestone-list (adapted from `subtask-list.tsx`), habit-picker.
- `screens/`: habits-view and goals-view (the Plan pills), habit-screen (page, with a pen to edit), habit-form (new and edit modal), goal-screen and goal-form, resolution-form, goals-history, year-review.
- Reused components: `ChoicePills`, `Fab`, `ProgressBar`, `DateTimeField`, `OptionalDateField`, `Card`, `EmptyState`, `Button`, `TextField`, `IconButton`, `useToday` (`src/lib/use-today.ts`), `useFocusAfterOpen`.

**Routes** (thin re-exports):
- `habit/new`, `habit/[id]/index`, `habit/[id]/edit`
- `goal/new`, `goal/[id]/index`, `goal/[id]/edit`
- `resolution/new`, `resolution/[id]`
- `plan/goals-history`, `plan/year-review`

**Plan tab:** `plan-screen.tsx` pills become Today · Upcoming · Calendar · Projects · Habits · Goals (a horizontal scroll, as now). The FAB follows the pill: New task, New habit or New goal.

**Home:** a `HomeHabits` section (today's scheduled habits, tickable in place) and `HomeGoals` (this month's active goals with progress) under `HomeToday`.

## Habit reminders (the riskiest part)

- **Reconcile:** `src/lib/notifications/reconcile.ts` generalises `DesiredReminder` to `{ id, kind: 'task' | 'habit', target_id, fire_at, title, body? }`. `signatureOf` includes kind and target. It stays pure: the nearest 60 overall.
- **Occurrences:** `growth/data/habit-reminders.ts` builds occurrences for the next 7 local days: one per scheduled day at `reminder_time`.
  - The identifier is `habit-<habitId>-<day>` (the iOS identifier rules allow it).
  - Skipped: days already done, paused or archived habits, and `per_week` habits whose week's target is met.
  - Today's occurrence disappears as soon as it's ticked, because a log write calls `notifyLocalChange` and that triggers a resync.
- **Source:** `reminders-runtime.tsx` combines the sources: `listFutureReminders` (tasks) plus the habit occurrences.
- **Categories:** a new `habitreminder` category with a single "Mark done" button (`opensAppToForeground: false`). It sets that day's count to the target. A tap opens `/habit/[id]`.
  - `ReminderData` and `intentFor` gain `kind`. Task responses keep working, and old scheduled task notifications without `kind` are treated as tasks.
- **Limits:** if the app isn't opened for more than 7 days, habit reminders stop until it's next opened. This goes in RUNBOOK, and on device it's very unlikely for a daily-use app. Habit occurrences can crowd out task reminders further away than the nearest 60; reconcile reschedules them as earlier ones pass.

## Execution mode

**batch** (the same as 2a, by the owner's earlier choice, re-confirmed when this plan is accepted). Run tsc, lint, jest and prettier after each step. Pause only for protected-file copies, Supabase SQL, or a blocker or the same approach failing twice. Device checks are collected into one checklist at the end.

## Order of work

1. **Domain:** schedule, streaks, stats and heatmap, goal and resolution progress, the log window, and the Zod schemas. Exhaustive unit tests: weekday schedules, per_week, pauses (open and closed), today not breaking, month, year and DST boundaries, counted habits.
2. **Local data:** migration 0003 (drafted in the scratchpad; the owner copies it in, plus `index.ts`), repositories with outbox writes, `SYNCED_TABLES` order, restore columns. Tests against real SQLite: the 7-day window, one log per day, pause ranges, milestone ordering, the resolution link table, upload order and restore of the new tables.
3. **Habits UI:** the Habits pill (Today's habits plus "Not today" and "Paused" groups, archived behind a link), habit form (name, description, schedule, simple or count with unit, reminder time), habit page (streaks, heatmap, rates, last 7 days tickable, pause/resume, archive, pen to edit, delete in edit), Home habits. Whole-app screen tests.
4. **Goals and resolutions UI:** the Goals pill ("Resolutions {year}", then This month · This year · Long term), goal form and page (milestones, the count stepper, achieved/drop), goals history, resolution form (goal picker, habit picker) and page, year review with a year switcher, Home goals. Screen tests.
5. **Habit reminders:** generalise reconcile (the existing reconcile tests keep passing untouched, which is the proof of no regression), habit occurrences, the category and response handling, the permission flow on first reminder time (reuse `useNotificationAccess`). Tests: skip-when-done, cancel on pause/archive/delete, per_week met, a mix with task reminders under 60, Mark done from a notification.
6. **Cloud:** the Supabase migration (tables, RLS select/insert/update for owner, no delete policy, same-owner composite FKs, indexes; drafted for the owner to copy and run) and `rls-check.sql` extended (owner-only plus cross-owner links for goals→milestones, habits→logs, resolutions→goal/habits). README and RUNBOOK: run order, the expected PASS count, habit-reminder notes.
7. **Close:** accessibility pass (VoiceOver labels on heatmap cells, steppers, 44pt, large text), CLAUDE.md Architecture line for `src/features/growth/` (protected: drafted, owner copies), plan.md "Changes during build" if anything moved, then `/review`.

## Risks

- **Streak and stat correctness:** this is the heart of habits. Pure functions with table-driven tests; days are local `YYYY-MM-DD` strings throughout (never instants), so DST can't shift a day.
- **Notification budget and identifiers:** covered by the reconcile tests; the generalisation is backward compatible with the already-scheduled task notifications (missing `kind` = task).
- **Plan tab with 6 pills:** it scrolls horizontally (fixed in 2a with `flexGrow: 0`); checked at large text on device.
- **Scope:** the biggest round yet in screens. If a step grows, it is split, not rushed.

## Constitution check

- Rule 5: `src/lib/db/migrations/0003-*` plus `index.ts`, the Supabase migration and CLAUDE.md are drafted in the scratchpad; the owner copies each in.
- Rule 3: existing tests aren't edited without the owner (this session the owner allowed me to apply test fixes myself; the plan adds new tests only).
- Rule 8: no new dependencies. Rule 10: additive migrations with down notes.
- Project rule 2: owner-only RLS plus same-owner links on all six tables. Rule 4: nothing deferred.
- No conflicts.

## Verification

- Each step: `npx tsc --noEmit`, `npx expo lint`, `npx jest`, `npx prettier --check .`.
- Supabase: `rls-check.sql`, all PASS (the count is stated in the README).
- **Owner device checklist at the end:**
  - create a daily, a weekday and a 3-per-week habit
  - tick, count and back-fill yesterday
  - check streaks and the heatmap
  - pause and resume
  - set a habit reminder 2 minutes ahead (it fires; ticking first suppresses it; Mark done from the notification works)
  - make goals with milestones and a count, then achieve one and see the history
  - add a resolution linked to a goal and a habit, and open the year review
  - check Home's habits and goals
  - check backup status after the changes
- At the end, every acceptance criterion in the spec is ticked against tests or the device, then `/review`.

## Changes during build

- Habit weekdays use 0 = Sunday … 6 = Saturday, like the rest of the app (the plan said 1–7); weeks still run Monday to Sunday.
- Resolutions got an edit route too (`resolution/[id]/edit`), matching tasks, habits and goals: the page is for reading and status, the pen opens the form.
- Links to habit, goal and resolution pages go through `src/features/growth/routes.ts`: the generated route types list folder index routes as fixed paths, so the dynamic form is cast in one place and proven by screen tests.
- `Checklist` was extracted from `SubtaskList` into `src/components/` so goal milestones reuse it (no behaviour change for task steps).
- `IconButton` now dims and announces `disabled` (used by the year review's "Next year").
- Owner request during the build: a chosen calendar day also lists its finished tasks (a "Done" group), committed on its own.
