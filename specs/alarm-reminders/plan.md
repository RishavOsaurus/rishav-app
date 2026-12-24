# Plan: alarm reminders (iPhone)

Spec: `specs/alarm-reminders/spec.md`. Approved by the owner 2026-12-24.

## What was found first

`react-native-alarm-scheduler` 1.1.1 can ring, but on iPhone:

- **Done** (its stop button) always opens the app, which then runs our code. Good: the task is ticked at once.
- **Snooze** (its second button) only writes a note. The next ring would need our JavaScript running, which isn't certain with the app closed and the phone locked.

So Snooze is done in the iPhone code: a small `patch-package` patch (already used in this project) makes the Snooze button stop the ring and set the next alarm itself. **This needs a new iPhone build.**

## Order of work

1. **Database** (protected, owner copies in): local migration 6 and `20261224000001_alert_style.sql` add `alert_style` to `task_reminders`, `habits` and `important_dates`, and `remind_time` (default 09:00) to `important_dates`. Migration, backup and restore tests, plus a check in `rls-check.sql`.
2. **Snooze patch**: the snooze intent stops the ringing alarm, schedules a new one 10 minutes ahead with the same title, buttons and metadata, and records when it will ring. Snoozing a snoozed alarm works the same way.
3. **`src/lib/alarms/`**: a wrapper around the package that is safe in Expo Go and tests (loaded lazily, `alarmsAvailable()`), permission, and a fixed UUID made from a reminder's id, because iOS accepts only UUIDs.
4. **Scheduling**: `DesiredReminder` gains `style`. The sources pass it on. One sync splits the list: notifications as today, alarms compared with the phone's own list by signature (the 20 soonest). Without permission or support, alarms fall back to notifications. A snoozed alarm that is still waiting is left alone unless its task or habit is finished, changed or deleted.
5. **Done and Snooze**: read the recorded actions at start, on return to the app and live. Each is applied once, then cleared. A snooze never moves the reminder's own time.
6. **Screens**: a Notification | Alarm choice on each task reminder, in the habit form and on each date, plus a time for each date. A clear message when the iPhone's alarm permission is off. The saved style is shown on the view pages.
7. **Remove** the test alarm button and its test.
8. **Guides**: README and RUNBOOK; CLAUDE.md drafted for the owner.
9. **`/review`**, fix what it finds, full checks.
10. **Upload and build** (allowed by the owner for this night, 2026-12-24; no update is sent to the phone): private-data scan, push the clean version, one iPhone build, fixing the build if it fails.
11. **On the iPhone** (owner): install the new `.ipa` through SideStore, then the spec's checklist.

## Execution mode

**Batch**, overnight. A blocker is written down and skipped if the rest can go on without it. Otherwise work stops there.

## Risks

- **Riskiest: Snooze on a locked phone.** It can only be proven on the real iPhone. If iOS refuses to set an alarm from the button, everything else is finished, a new `.ipa` is still built, and the owner is told and decides about Snooze (their choice, 2026-12-24).
- **Too many alarms.** iOS doesn't publish its limit, so only the 20 soonest are set, and the rest follow as they ring or the app opens.
- **A double ring** (notification and alarm). Tests cover changing style both ways.
- **The old app:** once the new build is out, updates no longer reach the old one until the new `.ipa` is installed.

## Files that change

`src/lib/db/migrations/`, `supabase/`, `patches/`, `src/lib/alarms/` (new), `src/lib/notifications/`, `src/features/{plan,growth,people,profile}/`, `jest/setup.js`, `README.md`, `RUNBOOK.md`, `CLAUDE.md` (owner).

## Rejected

- A Snooze that opens the app: no use on a locked phone.
- Our own alarm module: much more code to own than a small patch.
- An update without a new build: Snooze would then be unreliable.

## Constitution check

No conflicts. Rule 5: protected files are copied in by the owner. Rule 8: no new package. Rule 10: only adds columns, and existing rows stay notifications.

## Changes during build

- **Snooze doesn't move a task's reminder time.** The review found that it would make a repeating task drift 10 minutes later with every snooze. The iPhone holds the snoozed ring by itself.
- Beyond the 20 soonest, an alarm waits as a notification, so it's never lost if the app isn't opened.
- The owner switched to SideStore, so the guides lead with it.
- Build number is now 2, so Profile → About shows which build is installed.

## Result (2026-12-24)

- 591 tests, types, lint and formatting pass. GitHub run 51414209966 built release `ios-1.0.0-2` (build 2) first time.
- The Snooze patch is in the built app, and the fingerprint changed, so updates made for this build can't reach build 1.
- Still to prove on the owner's phone: Snooze while locked with the app closed (twice in a row), Done, a habit and a birthday alarm, and data kept after installing over build 1.
