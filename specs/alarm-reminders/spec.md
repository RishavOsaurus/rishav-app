# Spec: alarm reminders (iPhone)

2026-12-24. Source: `intent/alarm-reminders.md`. Approved by the owner 2026-12-24.

## Problem

A reminder dings once and is easy to miss. For things that matter, the owner wants it to ring like the Clock alarm until they answer it.

## Goals

1. Each task reminder, habit reminder and birthday or date reminder can be a **Notification** (as today, the default) or an **Alarm**.
2. An alarm rings loudly on silent and over the lock screen until the owner taps **Done** or **Snooze**.
3. **Snooze** rings again 10 minutes later, even if the app is closed and the phone stays locked.
4. **Done** on a task alarm completes the task; on a habit alarm it ticks that day; on a birthday alarm it just stops.
5. Finishing, changing or deleting the thing removes its alarm.
6. The choice is backed up and restored with everything else.

## Non-goals

- Custom sounds, a different snooze length, a snooze countdown on the lock screen.
- Alarms on Android (no Android app yet) or in Expo Go. There, an Alarm arrives as a normal notification.
- A general alarm clock, unrelated to a task, habit or date.

## Acceptance criteria

- [ ] Every existing reminder stays a Notification and behaves as before.
- [ ] Choosing Alarm asks for the iPhone's alarm permission once. If refused, the app says so, links to Settings, and sends a notification instead, so nothing is lost.
- [ ] A task, a habit and a birthday alarm each ring with the phone locked and on silent.
- [ ] Snooze rings again after 10 minutes with the app closed. Snoozing twice works.
- [ ] Done updates the task or habit, once, even if the app was closed.
- [ ] One reminder never arrives as both a notification and an alarm.
- [ ] Each birthday or date has its own reminder time, 9:00 unless changed. An alarm rings on the day at that time. The day-before reminder stays a notification, at the same time.
- [ ] The style survives backup and restore.
- [ ] The temporary test button is gone.

## Constitution check

Additive database change (rule 10), drafted for the owner to copy in (rule 5). No new package. Nothing is sent anywhere new.
