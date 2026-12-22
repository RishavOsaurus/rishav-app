# Intent: Phase 2a — Tasks, Projects and Reminders

Source: owner (Rishav), 2026-12-16. Based on PRD §17 Phase 2, §6.1, §6.2, §6.6 and §10 (`docs/initial_docs.md`), plus answers given in conversation.

## How Phase 2 is split

PRD Phase 2 (the Plan module) is delivered in three rounds, each usable on the phone before the next starts (owner's choice):

- **2a (this intent):** tasks, projects and reminders with phone notifications.
- **2b:** goals, resolutions and habits.
- **2c:** people and birthdays.

Tasks come first because the owner would use them most day to day.

## Problem

The owner doesn't track tasks today. Things to do live in their head, and they forget things. The app's Plan tab is an empty state. There is nowhere private to capture a to-do, see what's due today, or get reminded at the right time.

## Proposed outcome

When 2a is done, the owner can:

1. Quickly add a task from the Plan tab: a title, plus optionally a description, due date and time, priority and project.
2. Break a task into subtasks and tick them off.
3. Mark tasks done (and undo), with completed tasks kept as history rather than deleted.
4. Make a task repeat (for example daily, weekly or monthly). Completing one occurrence produces the next.
5. See a **Today** list (due today and overdue), an **Upcoming** list grouped by day, each project's task list, and a **month calendar** showing which days have tasks.
6. Group tasks into **projects** with a description, start and target dates, status and a progress figure from their tasks.
7. Set a **reminder** on a task and get a real **phone notification** at that time, even with the app closed, and snooze it or mark the task done from the notification.
8. Search and filter tasks (by text, priority, project, status).
9. See today's tasks on Home instead of the empty state.
10. Have everything saved on the phone first, then **backed up to their Supabase cloud** when online, so losing or resetting the phone doesn't lose the data.

## Affected users and systems

- **User:** the owner only, mainly on iPhone (Android must work).
- **Systems:**
  - Local SQLite on the phone: new tables for tasks, subtasks, projects and reminders, through the existing migration runner.
  - The existing `sync_outbox` table, used for the first time to queue changes for upload.
  - Supabase PostgreSQL: matching tables with Row Level Security (owner-only), as new migrations.
  - Local phone notifications (Expo Notifications), scheduled on the device.
  - The Plan tab and Home screen.

## Constraints

- Local-first: every change is saved on the phone immediately and works offline. Upload to Supabase happens later and retries until it succeeds (PRD §13).
- Owner-only data: every new cloud table has RLS restricted to the owner. No sharing.
- UUID ids, UTC timestamps, soft deletes (so deletions also reach the cloud).
- Notifications are local to the device, with no push server. They must work in Expo Go during testing.
- Follows the existing design system and the sage design reference; accessible (VoiceOver, large text, 44pt targets).
- Nothing from the PRD's deferred list (§16): no AI, voice notes, OCR or collaboration.
- Full sync hardening (conflict handling across devices, pulling remote changes) stays in PRD Phase 6. 2a needs reliable upload of this phone's changes (a backup), not multi-device editing.

## Decisions (owner, 2026-12-16: "go with your proposals")

- **Restore:** included. On a fresh install where the local database has no Plan data, the app offers to restore tasks, projects and reminders from Supabase.
- **Recurrence:** daily, weekly on chosen weekdays, monthly, yearly, and "every N days/weeks".
- **Priorities:** none, low, medium, high.
- **Categories:** projects only in 2a; labels/categories later.
- **Completed tasks:** hidden from Today and Upcoming once done, and shown in a "Completed" view.

## Open questions

None for now.
