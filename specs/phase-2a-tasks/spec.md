# Spec: Phase 2a — Tasks, Projects and Reminders

Source: `intent/phase-2a-tasks.md` · PRD `docs/initial_docs.md` §6.1, §6.2, §6.6, §10, §13 · 2026-12-16

## Problem

The owner doesn't track tasks; they live in their head and things get forgotten. The Plan tab is an empty state, and there is nowhere private to capture a to-do, see what's due, or be reminded at the right time.

## Goals

1. Capture and manage tasks with subtasks, due date/time, priority (none/low/medium/high), project, description and recurrence.
2. Group tasks into projects with dates, status and progress.
3. Review work through Today, Upcoming, Completed, project lists and a month calendar, with search and filters.
4. Remind the owner with local phone notifications that can snooze or complete the task.
5. Keep all of it local-first and backed up to the owner's Supabase, restorable onto a fresh install.

## Non-goals

- Goals, resolutions, habits (2b); people and birthdays (2c); reminders for anything other than tasks.
- Labels/categories, tags, attachments, task notes beyond a description.
- Multi-device editing, conflict resolution and pulling remote changes into a non-empty phone (PRD Phase 6).
- Push notifications from a server; widgets; Siri/shortcuts; sharing or collaboration; anything on the deferred list (§16).
- Week/day calendar views and drag-and-drop rescheduling.

## User stories

1. As the owner, I add a task in a few seconds from the Plan tab, with just a title if I'm in a hurry.
2. As the owner, I open Plan and see what's due today and overdue, then what's coming up, so nothing slips.
3. As the owner, I break a bigger task into subtasks and tick them off.
4. As the owner, I set a task to repeat and, when I finish it, the next one appears with the right date.
5. As the owner, I group tasks into a project and see how far along it is.
6. As the owner, my phone notifies me at the time I chose, and I can snooze it or mark it done without opening the app.
7. As the owner, I glance at a month calendar to see which days are busy, and tap a day to see its tasks.
8. As the owner, if I lose or reset my phone, I sign in on the new install and get my tasks back.

## Acceptance criteria

**Tasks**
- [ ] A task needs only a title (1–200 characters). Description, due date, optional due time, priority, project and recurrence are optional.
- [ ] Tasks can be edited, completed, un-completed and deleted. Deleting asks for confirmation. Completing records when it happened.
- [ ] Subtasks can be added, edited, ticked, reordered and deleted. A task shows "n of m" subtasks done.
- [ ] Recurrence supports daily, every N days, weekly on chosen weekdays, every N weeks, monthly and yearly. Completing a recurring task keeps the completed occurrence in history and creates the next one from its due date, never in the past relative to today. Month-end dates (e.g. the 31st) fall back to the month's last day.

**Views**
- [ ] Today shows overdue (marked as such) and due-today tasks, ordered by time, then priority. Upcoming shows future tasks grouped by day. Tasks without a due date appear in an "Anytime" group.
- [ ] Completed shows finished tasks, newest first. Done tasks never appear in Today or Upcoming.
- [ ] The month calendar marks days that have open tasks; tapping a day lists them. It moves between months.
- [ ] Search matches title and description. Filters: priority, project, status (open/done).
- [ ] Home replaces its empty state with today's open tasks (or a calm "nothing due today" message).
- [ ] Every list has a designed empty state. All dates show in the phone's local time zone; all stored times are UTC.

**Projects**
- [ ] Projects have a name, optional description, start and target dates, and a status (active, on hold, done, archived).
- [ ] A project shows its tasks and progress as done/total tasks. Deleting a project asks whether to delete its tasks or keep them without a project.

**Reminders and notifications**
- [ ] A task can have one or more reminders at a date and time. Each schedules a local notification that fires with the app closed.
- [ ] The notification offers "Snooze 10 min" and "Mark done"; both work without opening the app. Tapping it opens that task.
- [ ] Editing, completing, deleting or rescheduling a task updates or cancels its notifications. Recurring tasks reschedule reminders for the next occurrence.
- [ ] The app asks for notification permission the first time a reminder is set, and explains plainly if it's denied.

**Backup and restore**
- [ ] Every change saves locally first and works fully offline.
- [ ] Changes upload to Supabase when online (on change, app foreground and connection restored), retrying failed uploads without duplicating or losing data. Deletions upload as soft deletes.
- [ ] Profile shows backup status: "All backed up", "n changes waiting" or a plain error, plus a "Back up now" button.
- [ ] On a fresh install with no local Plan data, the app offers to restore tasks, projects, subtasks and reminders from Supabase.
- [ ] New cloud tables have RLS restricting every row to its owner (verified by extending `supabase/tests/rls-check.sql`).

**Quality**
- [ ] Screens follow the design system in light and dark; VoiceOver labels, 44pt targets and large text work on every new screen.
- [ ] Tests cover recurrence dates, Today/Upcoming grouping, the upload queue (retry, idempotency, soft delete), notification scheduling decisions and restore.
- [ ] `npx tsc --noEmit`, `npx expo lint`, `npx jest` pass.

## Constitution check

- Rule 5: new local migrations (`src/lib/db/migrations/`) and Supabase migrations (`supabase/migrations/`) are protected paths, so they need the owner's confirmation per file.
- Project rule 2: every new table is owner-only under RLS. Rule 4: no deferred features. Rule 10: migrations are additive, with no data loss.
- Rule 8: new dependencies (expected: Expo Notifications, a network-status library, possibly a calendar component) are each justified, maintained, permissively licensed and SDK-matched.
- No conflicts.
