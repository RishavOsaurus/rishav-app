# Spec: the installed app (iPhone, sideloaded for free)

2026-12-22. Source: owner, in conversation, and `intent/alarm-reminders.md` (alarms depend on this round).

## Problem

The app only runs inside Expo Go, with the PC's dev server on. It has no icon of its own, stops working away from the PC, and can't ring real alarms, because Expo Go can't take new iPhone features.

## Goals

1. The Rishav App is on the owner's iPhone as its own app, with its own icon and name, and works with the PC off.
2. It costs nothing: a free Apple ID, SideStore, and GitHub's free Mac builds for public projects.
3. The owner's existing data arrives through the cloud backup, with nothing lost.
4. The weekly refresh runs on the phone by itself, through a nightly Shortcut.
5. Everyday changes (screens, fixes) reach the phone without reinstalling.
6. We learn whether a real iPhone alarm rings in a free-signed app, before the alarms round is specified.

## Non-goals

- The Android app (later round).
- The alarm feature itself: no Notification/Alarm choice, no Done or Snooze.
- The App Store, TestFlight or a paid Apple account.
- Remote push notifications. Reminders stay scheduled on the phone.
- Two-way sync between devices (Phase 6).

## User stories

- I tap my app's icon anywhere, and it opens without my PC.
- I sign in once and see the tasks, habits, goals and people I already had.
- I don't have to think about the 7-day limit in a normal week.
- When something is fixed, I get it by reopening the app.
- I can follow a plain guide to install the app again, or to fix it after an iPhone update.

## Acceptance criteria

- [ ] A GitHub build, started on purpose, produces an installable `.ipa` from the public code. It fails if tests, types or lint fail.
- [ ] No secret is in the code, the build log or the app. The app holds only the Supabase address and public key.
- [ ] The app installs through SideStore, with the right icon and name, and opens on mobile data with the PC off.
- [ ] Before switching, Expo Go shows everything backed up. After sign-in, the installed app has the same tasks, projects, habits, goals, resolutions, people and dates.
- [ ] Face ID lock, contact picking, both calendars, themes, backup and restore work in the installed app.
- [ ] A task, a habit and a birthday reminder each arrive with the phone locked.
- [ ] Installing a newer build over the old one keeps the data on the phone.
- [ ] The nightly Shortcut refreshes the app without help, seen by the days left going back to 7.
- [ ] A small text change reaches the phone without a reinstall. An update that needs a new build is never sent to an old one.
- [ ] A test alarm, scheduled from a temporary button, is tried with the phone locked and silenced. The result, ringing or not, is written into `intent/alarm-reminders.md`, and the button is removed.
- [ ] RUNBOOK has plain steps for: first install, new build, nightly refresh, missed refresh, and re-linking after an iPhone update.

## Risks to settle in the plan

- **The alarm may not ring** on a free account. Then alarms need another approach or a paid account, and the owner decides. Goals 1 to 5 still stand.
- **Two copies of the app:** Expo Go and the installed app would both remind and both back up. After the switch, Expo Go is for testing only.
- **Updates without reinstalling** need a hosting service. Expo's is the natural one, needs a free Expo account, and would receive the app's code (already public), not personal data. Owner's approval needed.
- **Test alarm safety:** the test must not touch real reminders.

## Constitution check

- Rules 1 and 2: build settings are kept outside the code, and the build runs the checks first.
- Rule 8: any alarm or updates package is checked live for version, licence and upkeep.
- Rule 12: the Expo account is a new outside service, so it waits for the owner's yes.
