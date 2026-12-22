# Intent: alarm-style reminders

Captured 2026-12-16 from the owner, in their words where possible.

## Problem

A reminder today is an ordinary notification: it dings once and is easy to miss, especially with the phone locked. For things that really matter, the owner wants it to buzz like an alarm, not just a reminder.

## Proposed outcome

- Every reminder can be one of two types: **Notification** (as today) or **Alarm**.
- An Alarm rings like the phone's Clock alarm: loud, over the lock screen, and it keeps going until the owner taps **Done** or **Snooze**. Ignoring it does not quietly end it.
- Alarms are available for **task reminders, habit reminders and birthday reminders**.
- Owner's choice: **build real alarms together with the installed app**, not a weaker in-between version in Expo Go.

## Affected users and systems

- The owner only, on an iPhone running **iOS 26 or newer**. Android should work too, since the app targets both.
- Reminder storage for tasks, habits and people (the type per reminder), the notification scheduler and reconcile, and the reminder editors on each screen.
- The installed-app setup (development or release build, and sideloading via SideStore on iPhone), which alarms depend on.

## Constraints

- Real alarms are not possible in Expo Go:
  - iPhone: they need Apple's AlarmKit (iOS 26+), a native module, an `NSAlarmKitUsageDescription` entry, and a built app.
  - Android: they need exact-alarm and full-screen-intent permissions in a built app.
- No Expo-maintained AlarmKit module exists. A community package has to be chosen on the constitution's dependency rules (maintained, permissive licence, latest stable checked live), or a small local Expo module written.
- Notification reminders must keep working as they do today, in Expo Go and in the installed app.
- The PRD's deferred list still applies, and nothing is sent anywhere new.

## Decisions (owner, 2026-12-22)

- **Order:** the installed app is its own round first, sideloaded; alarms straight after.
- **Snooze:** 10 minutes, as task reminders do today.
- **Habit alarms:** Done ticks off today's habit.
- **Sound:** the phone's default alarm sound.

## Open questions

- **AlarmKit when sideloaded with a free Apple ID: probably works, not proven.** Several developers report that AlarmKit needs no entitlement, only `NSAlarmKitUsageDescription` and the owner's permission. We found nobody reporting an alarm actually ringing on a free-signed build, and Apple's own pages could not be read. So the installed-app round must include a small test alarm on the owner's iPhone before the alarms round is specified.
- A snooze that shows a countdown reportedly needs a widget extension. Whether an extension uses up one of the free account's 10 weekly App IDs is unknown.
