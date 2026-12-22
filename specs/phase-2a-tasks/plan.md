# Plan: Phase 2a — Tasks, Projects and Reminders

Spec: `specs/phase-2a-tasks/spec.md` · Intent: `intent/phase-2a-tasks.md` · 2026-12-16

## Context

The owner doesn't track tasks, and the Plan tab is an empty state. 2a delivers the first real feature: tasks, subtasks, projects, Today/Upcoming/Calendar views, local phone reminders, and a local-first cloud backup with restore. It is the first use of the outbox (`sync_outbox`, Phase 1) and sets the data pattern (repository, outbox, sync) every later module will reuse, so the pattern matters as much as the feature.

## Verified versions (npm, 2026-12-16; installed with the agent CLI `install` so they match SDK 58)

All MIT-licensed and maintained, each with a stated reason:
- `expo-notifications` 58.1.x: local reminder notifications. Local notifications work in Expo Go; push doesn't, and isn't needed.
- `expo-network` 58.0.x: tells us when the connection comes back, so the backup runs. First-party, so it's chosen over `@react-native-community/netinfo`.
- `expo-crypto` 58.0.x: UUIDs (`randomUUID`). Hermes has no `crypto.randomUUID`.
- `@tanstack/react-query` 5.108.x: PRD §3 stack. Caches the screens' local queries and refreshes them after writes.
- `@expo/ui` (already installed): the native date/time picker (`@expo/ui/community/datetime-picker`, in Expo Go).
- No calendar library: the month grid is ours, about 120 lines, built on the design tokens.

## Architecture

```
src/features/plan/
  domain/            # pure, fully tested: recurrence.ts, grouping.ts (Today/Upcoming/Anytime), progress.ts, schema.ts (Zod)
  data/              # repositories over SQLite: tasks-repo.ts, projects-repo.ts, subtasks-repo.ts, reminders-repo.ts
  hooks/             # TanStack Query hooks: useTodayTasks, useUpcoming, useProject, useMonthMarks, mutations
  screens/ components/   # plan-screen (segments: Today, Upcoming, Calendar, Projects), task-editor, quick-add, month-grid, task-row
src/lib/sync/        # generic outbox + upload engine (reused by later modules): outbox.ts, uploader.ts, restore.ts, use-backup-status.ts
src/lib/notifications/   # permission.ts, reconcile.ts (pure: desired vs scheduled), scheduler.ts, actions.ts
src/lib/db/migrations/0002-create-plan-tables.ts   # PROTECTED
supabase/migrations/2026121600000x_plan_tables.sql # PROTECTED
src/app/(tabs)/plan.tsx, src/app/task/[id].tsx (formSheet), src/app/task/new.tsx, src/app/project/[id].tsx, src/app/project/new.tsx, src/app/plan/completed.tsx
```

Key design choices:
- **Data model:** local and cloud have the same columns. `projects` (name, description, start_date, target_date, status), `tasks` (title, description, due_date `YYYY-MM-DD`, due_time `HH:mm` or null, priority 0–3, project_id, recurrence JSON, completed_at, position), `subtasks` (task_id, title, done, position), `task_reminders` (task_id, fire_at UTC ISO). Every table has `id` (UUID), `created_at`, `updated_at` and `deleted_at` (soft delete). In the cloud, each row also has `user_id default auth.uid()`. Due *dates* are calendar dates, not instants, so "due Tuesday" stays Tuesday when travelling. Instants such as reminders and timestamps are UTC.
- **Writes:** every repository write runs one SQLite transaction that changes the row and appends an outbox entry (`entity`, `entity_id`, `op`, full-row `payload`). Screens never write SQL directly. After a write, the matching query keys are invalidated.
- **Upload (`src/lib/sync/uploader.ts`):** it reads the outbox oldest first and keeps only the latest entry per row. It upserts to Supabase by `id`, so a retry never duplicates. Entities go in parent-first order (projects → tasks → subtasks/reminders). On success it removes those outbox rows. On failure it increments `attempts`, records `last_error` (never the payload) and backs off. It runs after each write (debounced), when the app comes to the foreground, when the connection is restored, and from "Back up now". A single in-flight lock means two runs never interleave. Conflicts: last write wins by `updated_at`, which is fine because there is one device (multi-device is Phase 6).
- **Restore:** at startup after sign-in, if the local Plan tables are empty and the cloud has rows, a sheet offers "Restore N tasks from your backup". Restoring pages through the rows and inserts them without outbox entries, in one transaction.
- **Recurrence (`domain/recurrence.ts`):** the rule is `{ kind: 'daily' | 'weekly' | 'monthly' | 'yearly', interval, weekdays? }`. `nextDue(rule, currentDue, today)` advances until the date is on or after today. Month-end clamps to the last day (31 Jan → 28/29 Feb). Completing a recurring task marks it done (history) and inserts the next occurrence, copying its subtasks (unticked) and reminders shifted by the same offset, all in one transaction.
- **Notifications:** `reconcile.ts` is pure. It takes the open tasks' reminders and `now`, and returns the desired schedule: future reminders only, at most the nearest 60 (iOS allows 64 pending). `scheduler.ts` compares that with `getAllScheduledNotificationsAsync` by identifier (the reminder id), then cancels and schedules the difference. It runs after reminder-affecting writes and on app start. A notification category `task-reminder` has "Snooze 10 min" and "Mark done", which don't open the app. A response listener handles them, plus `getLastNotificationResponseAsync` at startup. Tapping a notification opens `/task/[id]`.
- **UI:** following the sage reference:
  - The Plan tab has a pill segment row (Today · Upcoming · Calendar · Projects), like the reference's chip row, plus a search icon and a floating "+".
  - Quick add is a `formSheet` with a title field, date chips (Today, Tomorrow, Pick…) and a priority choice.
  - The task detail is a native sheet with subtasks, repeat, reminders and project.
  - Rows are frosted cards with a round check target of at least 44pt. Priority shows as a small coloured dot (from tokens) plus text for VoiceOver.
- **Testing:** pure domain logic gets plain unit tests. Repositories and the uploader run against **real SQLite in Jest via Node's built-in `node:sqlite`**, through a small adapter with the same API as our executor. The Supabase client is the existing fake, extended with an in-memory table store and switchable failures.

## Files that change

New: everything above plus their tests (`src/features/plan/**/__tests__`, `src/lib/sync/__tests__`, `src/lib/notifications/__tests__`), `jest/sqlite-node.ts`. Edited:
- `app.json`: the expo-notifications plugin.
- `src/app/_layout.tsx`: QueryClientProvider, sync and notification start-up, and the task/project routes.
- `src/features/home/home-screen.tsx`: today's tasks.
- `src/features/profile/`: backup status.
- `src/lib/db/migrations/index.ts`: protected.
- `jest/setup.js` and `jest/supabase-fake.ts`: fakes for notifications, network and the table store.
- `supabase/tests/rls-check.sql`: new tables.
- `README.md`, `RUNBOOK.md`.
- The spec, if a decision changes.

## Execution mode

**batch** (owner's choice, 2026-12-16: "build it all, report at end"). Work through every step without stopping, running tsc, lint and jest after each. Pause only when the owner is genuinely needed: copying protected migration files, running SQL in Supabase, the on-device notification check in step 5, or a blocker or the same approach failing twice. The per-step *Check* items below are collected into one device checklist for the owner at the end.

## Order of work

1. **Dependencies and local data:** install the four packages. Add migration 0002 (local plan tables and indexes; protected, drafted for the owner to copy in). Build the `node:sqlite` test adapter, the repositories with outbox writes, the Zod schemas, and the pure domain modules (recurrence, grouping, progress), all with tests. *Check:* tests pass; on the phone the log shows `[db] migrated 1 → 2`.
2. **Tasks UI:** the Plan tab segments with Today, Upcoming and Anytime, the "Completed" view, quick add, and the task detail (edit, subtasks, priority, date and time via the `@expo/ui` picker, complete/undo, delete with confirm), with empty states. *Check on phone:* add, edit, complete and delete tasks; light and dark; VoiceOver labels.
3. **Repeats and projects:** the repeat editor and next-occurrence on complete; project list, create, detail and progress; deleting a project with the keep/delete-tasks choice; the project filter. *Check:* a daily task advances; project progress updates.
4. **Calendar, search, Home:** the month grid with day marks and a day list; search and filters (priority, project, status); Home shows today's open tasks. *Check on phone.*
5. **Reminders:** the notifications plugin, permission flow (asked on first reminder, plain explanation if denied), reminder editor, reconcile and scheduler, the category with Snooze and Mark done, and tap-to-open. **First a quick on-device check that the actions run without opening the app in Expo Go** (see Risks). *Check:* a reminder 2 minutes out fires with the app closed; snooze and done work; editing a task moves its reminder.
6. **Cloud backup:** the Supabase migration with tables, RLS and indexes (protected; the owner runs it in the SQL Editor), `rls-check.sql` extended to the new tables, the uploader with triggers and backoff, and backup status plus "Back up now" in Profile. *Check:* the RLS check shows all PASS; airplane mode means changes wait, and turning it off backs them up; the rows appear in the Supabase table editor.
7. **Restore:** the restore offer on an empty local database. *Check:* delete the app's data in Expo Go (or reinstall), sign in, restore, and everything is back, reminders included.
8. **Polish and close:** accessibility pass (VoiceOver, large text, 44pt), design review from screenshots, README and RUNBOOK (backup and notifications troubleshooting), CLAUDE.md Architecture note on the sync pattern (protected, owner OK), then `/review`.

## Risks

- **Notification actions without opening the app:** iOS runs our handler if the app is suspended in memory. If the app was fully closed, the response may only reach JS on the next launch (`getLastNotificationResponseAsync`), so "Mark done" applies late and "Snooze" may not reschedule in time. *Mitigation:* check it on the device at the start of step 5. If it doesn't work, "Snooze" and "Mark done" open the app briefly (`opensAppToForeground: true`). That still takes one tap, but the screen flashes. Record any spec change in the spec.
- **iOS 64-notification limit:** only the nearest 60 reminders are scheduled; the rest are scheduled as earlier ones pass (reconcile runs on every start and write).
- **Sync correctness** (duplicates, lost deletes, parent-before-child, partial failures): parent-first ordering, upsert by id, soft deletes, the outbox removed only after success, and tests against real SQLite with failures injected mid-batch.
- **Time zones and DST:** due dates are local calendar dates; reminders are instants computed from local date and time when set. Tests cover a DST change and month ends.
- **`node:sqlite` in Jest** is experimental in Node 22. If it misbehaves under jest-expo, fall back to a pure-JS fake executor for the repository tests (less realistic). This gets checked first in step 1.
- **Scope:** this is the biggest round yet. If a step grows, it is split rather than rushed, and every addition outside the spec is flagged.

## Constitution check

- Rule 5 (protected): `src/lib/db/migrations/0002-*` and `supabase/migrations/*` are drafted in the scratchpad and the owner copies them in. A CLAUDE.md edit in step 8 needs the owner's OK.
- Rule 3: an existing test is never edited without the owner; new tests only.
- Rule 8/8a: four new dependencies, each justified above, MIT, latest SDK-matched.
- Rule 10: migrations are additive only; the down notes are in the files.
- Project rule 2: every new cloud table has RLS for owner-only select/insert/update and no delete policy (soft delete), verified by the extended `rls-check.sql`. Rule 4: nothing deferred.
- No conflicts.

## Verification

- Every step: `npx tsc --noEmit`, `npx expo lint`, `npx jest`, `npx prettier --check .` all pass before stopping.
- Device checks (owner, iPhone, Expo Go) gathered into one checklist at the end, including airplane mode for backup and a fresh install for restore. The notification-action check in step 5 happens mid-build, because the design depends on it.
- The extended `supabase/tests/rls-check.sql` shows PASS for every row.
- End: every acceptance criterion in `spec.md` is ticked against the device or tests, then `/review`.

## Changes during build

- Step 2: "New task" opens as a full modal sheet and a task opens as a pushed screen, not a `formSheet`. The form is long (date, repeat, priority, project, notes, steps) and scrolls better as a full page. Search was built in step 2 with the other task screens.
- Step 2: tests render the whole app on a real in-memory SQLite (`jest/expo-sqlite-fake.js`); the Jest timeout is 20 s because of that.
- After device testing (owner request, 2026-12-16): tapping a task (or its notification) opens a read-only **task page** (due, repeat, priority, project, reminders, notes, tickable steps, big Mark done) with a pen button to the **edit form** (`/task/[id]/edit`, modal; delete lives there). Reminders can be chosen in the **New task** form and are saved with the task in one transaction. Notifications show "Due Fri 20 Dec, 15:00" under the title.
