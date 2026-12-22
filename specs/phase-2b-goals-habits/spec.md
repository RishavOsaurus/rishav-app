# Spec: Phase 2b — Goals, Resolutions and Habits

Source: `intent/phase-2b-goals-habits.md` · PRD `docs/initial_docs.md` §5, §6.3, §6.4, §6.5, §13 · 2026-12-16

## Problem

The owner can track tasks but has nowhere for longer aims (this month, this year, someday) or the daily routines that get them there. Habits drop off when nothing shows the streak, and resolutions are forgotten because nothing keeps them in view or measures them.

## Goals

1. Build habits with flexible schedules, daily ticks or counts, streaks, a heatmap, stats and an optional daily reminder.
2. Set goals for this month, this year or the long term, measured by milestones and/or a number to reach.
3. Keep yearly resolutions linked to goals and habits, and review each year.
4. Show today's habits and this month's goal progress on Home.
5. Keep all of it local-first, backed up to Supabase and restorable, like tasks.

## Non-goals

- Linking tasks to goals; money or savings goals (Phase 3 Money); people and birthdays (2c).
- Alarm-style habit reminders (the alarm round after 2c); more than one reminder per habit.
- AI suggestions or coaching, sharing, social or leaderboards, widgets, anything on the deferred list (§16).
- Ticking habits for future days, or more than 7 days back.
- Multi-device editing and conflict resolution (Phase 6).

## User stories

1. As the owner, I open Home in the morning and tick off habits as I do them, tapping + for counted ones like water.
2. As the owner, I see my streak grow and a grid of the last weeks, so I don't want to break the chain.
3. As the owner, my phone reminds me in the evening if I haven't done a habit yet that day.
4. As the owner, I pause a habit while I'm ill or travelling without losing my streak.
5. As the owner, I set a goal like "Read 12 books this year" and update the count, or break "Learn to drive" into steps.
6. As the owner, in January I write my resolutions, link them to goals and habits, and at year end see what I kept.

## Acceptance criteria

**Habits**
- [ ] A habit has a name (1–100 characters), an optional description, and a schedule: every day, chosen weekdays, or N times per week (1–7; weeks run Monday to Sunday).
- [ ] A habit is either a simple tick, or has a daily target number (2–999) with an optional unit (e.g. "glasses"). A counted habit's day is done when the count reaches the target; + and − change the count, and it never goes below 0.
- [ ] Today and up to 7 days back can be ticked or un-ticked. Future days can't.
- [ ] A day belongs to the phone's local calendar day.
- [ ] **Streaks:**
  - The current and best streak count consecutive scheduled days that were done; for "N times per week", consecutive weeks that met N.
  - Today (or this week) doesn't break a streak until it's over.
  - Unscheduled days and paused days neither count nor break it.
- [ ] A habit's page shows the streaks, a heatmap of the last 12 weeks (each day's state also given in words for VoiceOver), and its completion rate for this month and all time.
- [ ] A habit can have one optional reminder time.
  - It notifies on scheduled days (any day for "N times per week" until the week's target is met), with the app closed.
  - It skips a day already done before the reminder time.
  - Pausing, archiving or deleting a habit cancels its reminder.
- [ ] Habits can be edited, paused and resumed, archived and unarchived, and deleted (with confirmation). Paused and archived habits don't appear on Today or Home.

**Goals**
- [ ] A goal has a title (1–200 characters), an optional description, a timeframe (this month, this year or long term), and optional start and target dates.
- [ ] Progress comes from milestones (done of total), a number to reach (current of target, updated by hand, never below 0), or both (the average of the two). With neither, the goal only has a status.
- [ ] Milestones can be added, renamed, ticked, reordered and deleted.
- [ ] A goal's status is active, achieved or dropped.
  - Achieved records the date.
  - Achieved and dropped goals leave the active list and remain in a history view.

**Resolutions**
- [ ] A resolution has a year (defaulting to this year), a title, an optional description, an optional linked goal and any number of linked habits.
- [ ] Its progress is the average of the linked goal's progress and the linked habits' completion rate for that year. With nothing linked, it has no progress bar.
- [ ] A resolution's status is open, kept or not kept.
- [ ] A **year review** for a chosen year lists:
  - resolutions and their status
  - goals achieved and dropped that year
  - each habit's completion rate and best streak that year

**Placement**
- [ ] The Plan tab gains Habits and Goals pills. Goals shows a "Resolutions {year}" section above the goals grouped by timeframe, plus links to the history and the year review.
- [ ] Home shows today's scheduled habits, tickable in place, and the progress of this month's goals. Each has a designed empty state.

**Backup and restore**
- [ ] Every new table saves locally first, works offline, uploads through the outbox, and restores on a fresh install (restore now also covers 2b data).
- [ ] New cloud tables have owner-only RLS, and links stay within one owner (as for 2a). `supabase/tests/rls-check.sql` is extended to verify both.

**Quality**
- [ ] Screens follow the design system in light and dark; VoiceOver labels, 44pt targets and large text work on every new screen.
- [ ] Tests cover:
  - streak and completion-rate rules (weekday schedules, N per week, pauses, today not breaking, month and year boundaries)
  - counted habits
  - the 7-day limit
  - goal and resolution progress
  - habit reminder scheduling (skip-when-done, cancel on pause, combined with task reminders within the 60 limit)
  - upload and restore of the new tables
- [ ] `npx tsc --noEmit`, `npx expo lint`, `npx jest` and `npx prettier --check .` pass.

## Constitution check

- Rule 5: a new local migration and a new Supabase migration are protected paths; the owner copies each in.
- Project rule 2 / RLS: every new table is owner-only, with same-owner links. Rule 4: nothing deferred.
- Rule 8: no new dependencies expected; the heatmap and streaks are built in-house.
- Rule 10: migrations are additive.
- No conflicts.
