# Intent: Phase 2b — Goals, Resolutions and Habits

Source: owner (Rishav), 2026-12-16. Based on PRD §6.3, §6.4, §6.5, §5 and §17 Phase 2 (`docs/initial_docs.md`), plus answers given in conversation.

## Where this sits

The second of three Phase 2 rounds: 2a tasks (done) → **2b goals, resolutions, habits** → 2c people and birthdays. After that come alarm-style reminders, then the installed app.

## Problem

The owner can now track tasks, but has nowhere to keep longer aims (things to achieve this month, this year or someday) or the small daily routines that get them there. Habits like exercise or reading are easy to drop when nothing shows the streak, and New Year resolutions get forgotten by February because nothing keeps them in view or measures them.

## Proposed outcome

When 2b is done, the owner can:

1. **Habits**
   - Create a habit with a schedule: every day, chosen weekdays, or a number of times per week.
   - Tick it off for the day. Most habits are a simple tick; some have a daily number to reach (8 glasses, 20 pages), ticked up with + taps.
   - See the current and best streak, a calendar heatmap of past days, and simple stats such as the completion rate this month.
   - Optionally get one daily reminder notification at a chosen time on its scheduled days.
   - Pause a habit (streaks don't break while paused) or archive it.
2. **Goals**
   - Create a goal for this month, this year or the long term, with optional start and target dates.
   - Measure progress by **milestones** (steps ticked off), by **a number to reach** (3 of 12 books, updated by hand), or both.
   - Mark a goal achieved, or drop it. Finished goals are kept as history.
3. **Resolutions**
   - Create resolutions for a year, each with a title and description, optionally linked to a goal and to habits.
   - Progress comes from what's linked; the owner marks it kept or not at the end of the year.
   - A simple year review: for a chosen year, which resolutions were kept, goals achieved and habit consistency.
4. **In the app**
   - The Plan tab gains **Habits** and **Goals** pills; resolutions sit inside Goals as a "This year" section.
   - Home shows today's habits to tick, plus monthly goal progress.
5. **Backup:** all of it saves on the phone first and backs up to Supabase with the same pattern as tasks, including restore on a fresh install.

## Affected users and systems

- **User:** the owner only, mainly on iPhone (Android must work).
- **Systems:**
  - Local SQLite: new tables for goals, milestones, resolutions, habits and habit logs (a new protected migration).
  - Supabase: matching tables with owner-only RLS (a new protected migration), plus `rls-check.sql` checks.
  - The sync outbox, uploader and restore (`SYNCED_TABLES`).
  - Local notifications: the reminders scheduler extended from task reminders to habit reminders, inside the iOS 64-notification limit.
  - The Plan tab and Home.

## Constraints

- Same as 2a: local-first and offline, UUID ids, UTC timestamps, soft deletes, owner-only RLS, additive migrations.
- A habit's "day" is the phone's local calendar day, so a tick at 23:30 counts for that day.
- Streaks must stay correct across weekday schedules, "N times a week", paused periods and missed days.
- Follows the design system and sage reference; accessible (VoiceOver, large text, 44pt targets). The heatmap must not rely on colour alone.
- Nothing from the deferred list (§16): no AI coaching or suggestions.
- Money-based goals (savings targets) belong to Money in Phase 3; in 2b a goal's number is a plain count.

## Decisions (owner, 2026-12-16)

- Habits: both a simple tick and a daily number to reach.
- Goals: progress by milestones and by a number to reach. No linked tasks.
- Habit reminders: yes, optional, one time per habit on its scheduled days.
- Placement: inside the Plan tab (Habits and Goals pills); Home shows today's habits.

## My proposals (to confirm)

- **"Daily goals"** from the PRD are covered by habits, so goals have three timeframes: this month, this year, long term.
- **Habit schedules:** every day, chosen weekdays, or N times per week (the week runs Monday to Sunday).
- **Streaks:** count scheduled days in a row that were done. Today doesn't break a streak until the day is over. For "N times a week", the streak counts weeks that met the target.
- **Heatmap:** the last 12 weeks on the habit's page, with each day's state also in words for VoiceOver.
- **A resolution's progress:** from its linked goal's progress and its habits' completion rate this year; with nothing linked, just kept or not kept.
- **Logging past days:** a habit's missed day can be ticked up to 7 days back (forgot to tick yesterday), not further.

## Open questions

- Should a habit's reminder skip days already ticked off? (Proposal: yes, if it's ticked before the reminder time, no notification that day.)
- Is 12 weeks enough for the heatmap, or should it be a full year on a scrollable view?
