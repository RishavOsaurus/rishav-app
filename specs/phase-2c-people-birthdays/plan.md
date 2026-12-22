# Plan: Phase 2c — People and Birthdays

Spec: `specs/phase-2c-people-birthdays/spec.md` · Intent: `intent/phase-2c-people-birthdays.md` · 2026-12-16

## Context

2a and 2b gave the owner tasks, habits and goals. 2c adds:
- a private directory of people (name, relationship, category, phone, email, notes, last in touch)
- birthdays and other yearly dates (anniversaries, custom named dates)
- reminders at 9:00 the day before and on the day
- **Upcoming birthdays** on Home, with a People page behind it
- an optional **Pick from contacts**

It reuses the existing patterns unchanged: repositories over `Db`, `saveAndQueue`, `usePlanWrite`, the uploader, restore and the notification reconciler. There is one new dependency, `expo-contacts`.

## Data model

Local migration 0004 (protected) and Supabase `20261218000001_people_tables.sql` (protected; RLS and a same-owner link). The same columns on both sides; the cloud also has `user_id default auth.uid()`. Every row has `id`, `created_at`, `updated_at` and `deleted_at`. PRD §12 names these tables `people` and `important_dates`.

| Table | Columns |
|---|---|
| `people` | name (1–100), relationship (≤50), category (`family`/`friends`/`work`/`other`, default `other`), phone (≤40), email (≤254), notes (≤5000), last_contact (`YYYY-MM-DD` or null), remind (0/1, default 1) |
| `important_dates` | person_id, kind (`birthday`/`anniversary`/`custom`), label (custom only, 1–60), month (1–12), day (1–31, valid for the month, 29 Feb allowed), year (null or 1900 to now), remind (0/1, default 1) |

- **The birthday is an `important_dates` row with kind `birthday`**, at most one per person. A local partial unique index on `(person_id) WHERE kind='birthday' AND deleted_at IS NULL` enforces that, and the repo upserts it from the person form.
  - This gives one source for Upcoming and for reminders.
- Dates are stored as month, day and year numbers, never as instants, so there's no time-zone shift.
- `SYNCED_TABLES`: `…resolution_habits, people, important_dates`.
- `restore.ts`: the restore offer counts people (a `peopleSummary` next to `growthSummary`).
- `isLocalEmpty` already loops over `SYNCED_TABLES`, so it needs no change.

## Architecture

New feature folder `src/features/people/`, the same shape as `growth/`:
- **`domain/`** (pure, heavily tested):
  - `annual.ts`
    - `nextOccurrence({month,day}, today)`: today counts, and 29 Feb → 28 Feb in non-leap years.
    - `yearsAt(year, occurrence)`: the age they're turning, or years married.
    - `upcoming(dates, today, days?)`: sorted nearest first, with ties broken by name.
  - `labels.ts`
    - `whenLabel`: "Today", "Tomorrow", or "Sat 20 Dec · in 4 days".
    - `dateTitle`: "Birthday", "Anniversary", or the custom label.
    - `turnsLabel`: "Turns 30", "25 years".
  - `avatar.ts`: `initials(name)`; `avatarTone(id)` gives a stable index into a small palette.
  - `schema.ts`: Zod schemas for a person and for an annual date (day valid for the month; a known-year birthday is not in the future).
  - `contact-map.ts`: `contactToForm(contact)`, a pure mapping from the picker result to form values.
- **`data/`**:
  - `people-repo.ts`: list, get, create, update, delete (also soft-deletes their dates), `setLastContact`, `setPersonRemind`, plus the birthday upsert inside create and update.
  - `dates-repo.ts`: list for a person, add, update, delete, `setDateRemind`.
  - `upcoming-repo.ts`: one join of people and dates for Upcoming.
  - `person-reminders.ts`: `listPersonReminders(db, now)`.
  - All writes go through `saveAndQueue`.
- **`hooks/`**: query keys under `['plan', 'people', …]`, so `usePlanWrite` refreshes them, as growth does.
- **`components/`**:
  - `avatar`: an initials circle. Colour pairs are added to `src/theme/tokens.ts` as `avatar-1..6` background and ink, with readable contrast in both themes.
  - `person-row`, `upcoming-row`, `annual-date-field`, `home-birthdays`.
  - `annual-date-field`: reuses `DateTimeField` (`src/components/date-time-field.tsx`) in date mode, plus a **"Year unknown"** switch that drops the year.
  - Reused: `ChoicePills`, `Fab`, `Card`, `EmptyState`, `Button`, `TextField`, `IconButton`, `useToday`, `useFocusAfterOpen`.
- **`screens/`**:
  - `people-screen`: search by name or relationship, a category pill filter, A–Z sections, a FAB, and an empty state.
  - `person-screen`: the read page, with call and message (`Linking` `tel:`/`sms:`), email (`mailto:`), **Talked today** plus a date pick for last contact, the dates list, the reminders switch, and the pen to edit.
  - `new-person-screen`, which has **Pick from contacts**.
  - `person-edit-screen`, with delete and confirmation.
  - `date-form-screen`: add or edit an anniversary or custom date, and delete it.
- **`routes.ts`**: cast href helpers, as in `src/features/growth/routes.ts`, because of the typed-routes gap for folder index routes.
- **Routes** (thin re-exports): `people.tsx`, `person/new`, `person/[id]/index`, `person/[id]/edit`, `person/[id]/date` (with an optional `dateId` param for edit). Registered in `src/app/_layout.tsx`: new and edit routes are modals, and index routes have title ''.
- **Home**: `HomeBirthdays` goes under `HomeGoals` in `src/features/home/home-screen.tsx`.
  - It shows the next 30 days, at most 5 entries, and a **See all** link to `/people`.
  - With no people yet it invites the owner to add someone; with nobody coming up it shows a quiet line.

## Reminders

- **Reconcile** (`src/lib/notifications/reconcile.ts`): `DesiredReminder.kind` gains `'person'`. `signatureOf` adds the prefix `person:` for that kind only, so task and habit signatures are unchanged.
- **`person-reminders.ts`** schedules each date's **next occurrence**:
  - one reminder at 9:00 the day before, with id `date-<dateId>-<YYYY-MM-DD>-eve`
  - one at 9:00 on the day, with id `date-<dateId>-<YYYY-MM-DD>-day`
  - only when both the person's and the date's `remind` are on
  - Times that have passed are skipped. After the day, the next year's occurrence is scheduled on the next sync.
  - Title: the person's name. Body: "Birthday tomorrow · turns 30", "Anniversary today · 25 years", or "Name day tomorrow".
- **Scheduler** (`src/lib/notifications/scheduler.ts`): `PersonReminderData {kind:'person', personId, reminderId, signature}`, with no action buttons. A tap opens the person.
- **Actions** (`src/lib/notifications/actions.ts`): `intentFor` gains `{kind:'open-person', personId}`.
- **Runtime**: `src/features/plan/reminders-runtime.tsx` adds `listPersonReminders` as a third source and routes `open-person` to `personHref(id)`.
- **Limits**: reminders share the nearest 60 slots with tasks and habits. Far-off birthdays wait until nearer ones pass, and reconcile runs on every start and change.

## Pick from contacts

- **Package**: `expo-contacts` 58.0.12. It is MIT-licensed, maintained by Expo, the SDK 58 line (checked live) and included in Expo Go.
  - Install with `npx expo install expo-contacts`.
  - Add the config plugin with `contactsPermission: "Lets you fill in a person from your contacts. Only the contact you pick is copied."`
- **API**: `Contact.presentPicker()` (the SDK 58 class API) returns `Contact | null`. Read the picked contact's name, phones, emails and birthday (`{day, month 1–12, year?}`; iOS only).
- **Permission**: the docs don't say whether the picker needs permission.
  - iOS's system picker normally doesn't. Android may.
  - Wrap the call: on a permission error, show "To pick from contacts, allow Contacts for Expo Go in Settings." and keep the form usable.
  - Never call anything that lists all contacts.
  - Verify on the device which prompt appears, if any, and record it in RUNBOOK.
- **Testing**: `jest/setup.js` gains an `expo-contacts` mock (a new fake file, `jest/contacts-fake.js`) so the screen test can pick a contact. `contactToForm` is unit-tested with missing fields.

## Execution mode

**batch** (the owner's choice for 2a and 2b; re-confirmed below).
- Run tsc, lint, jest and prettier after each step.
- Pause only for protected-file copies, Supabase SQL, a blocker, or the same approach failing twice.
- Device checks are collected at the end.

## Order of work

1. **Domain.** `annual`, `labels`, `avatar`, `schema`, `contact-map`. Table-driven tests:
   - 29 Feb in leap and non-leap years
   - 31 Dec → 1 Jan
   - today vs tomorrow
   - age with and without a year
   - unknown year
   - invalid days (31 Apr)
2. **Local data.**
   - Migration 0004 plus `index.ts`, drafted in the scratchpad; the owner copies them in.
   - Repositories, `SYNCED_TABLES`, and the restore summary.
   - Tests on real SQLite: birthday upsert (at most one), deleting a person deletes their dates, `last_contact` never in the future, upload order (people before dates), and restore.
3. **People UI.**
   - Avatar tokens, components, the people, person, new, edit and date screens, routes, and Home birthdays.
   - Whole-app screen tests:
     - add a person with a birthday
     - search and filter
     - Talked today
     - add and delete an anniversary
     - delete a person
     - Home shows upcoming and See all opens People
4. **Pick from contacts.** Install, the plugin, the fake, the button, and the permission message. Tests: picking fills the form, cancel leaves it unchanged, and a permission error shows the message.
5. **Reminders.** The kind `person` in reconcile, the scheduler and actions, `person-reminders.ts`, and the runtime source.
   - The existing reconcile, scheduler and habit reminder tests stay untouched and must still pass.
   - New tests: eve and day times, the switches, edit and delete cancelling, 29 Feb, a tap opening the person, and a mix with tasks and habits under 60.
6. **Cloud.**
   - The Supabase migration: tables, owner-only RLS for select, insert and update; no delete policy; `unique (id, user_id)` on people; the `(person_id, user_id)` link; indexes. Drafted for the owner to copy and run.
   - `rls-check.sql` gains about 5 checks: a signed-out visitor can't read people; another user can't read, change, add a date to your person, or overwrite by id.
   - README and RUNBOOK: run order, the new PASS count, reminder notes, and the contacts permission.
7. **Close.**
   - An accessibility pass: VoiceOver labels on avatar rows, call and email buttons and switches; 44 pt targets; large text.
   - The CLAUDE.md Architecture line for `src/features/people/`, drafted for the owner to copy.
   - plan.md "Changes during build".
   - `/review`, then the final report with the device checklist.

## Risks

- **Date correctness**: 29 Feb, year end and "today counts". Kept in pure functions on local `YYYY-MM-DD` strings, with table tests.
- **Contacts permission behaviour** is unknown from the docs. The design degrades gracefully and the device check decides. If the picker turns out to need full-contacts permission on iPhone, the owner will be told plainly before relying on it.
- **Notification budget**: three sources now. Covered by the reconcile cap and a mixed-source test.
- **Personal data**: phone numbers and emails are never logged; the contact fake in tests uses made-up data.

## Constitution check

- **Rule 5**: migration 0004 plus `index.ts`, the Supabase migration and CLAUDE.md are drafted in the scratchpad; the owner copies each in.
- **Rule 8**: one new dependency, `expo-contacts` (why: the owner chose Pick from contacts; maintained by Expo; MIT; latest stable for SDK 58, checked live).
- **Rule 10**: additive migrations with down notes.
- **Rule 12**: no data goes to outside services. `tel:`, `sms:` and `mailto:` only hand off to the phone's own apps when the owner taps.
- **Project rule 2**: owner-only RLS and same-owner links. **Rule 4**: nothing deferred.
- No conflicts.

## Verification

- **Each step**: `npx tsc --noEmit`, `npx expo lint`, `npx jest`, `npx prettier --check .`.
- **Supabase**: `rls-check.sql` returns all PASS (the count is stated in the README).
- **Owner device checklist**:
  - add people by typing and from contacts (note any permission prompt)
  - a birthday with and without a year (age shown or not)
  - an anniversary and a custom date
  - call, message and email buttons
  - Talked today
  - search and the category filter
  - Home Upcoming and See all
  - a test date set for tomorrow, to check the 9:00 notifications fire with the phone locked (or a temporary near time in the device check)
  - turning reminders off
  - deleting a person
  - Profile shows "All backed up"

## Changes during build

- **Contacts permission is needed after all.** `Contact.presentPicker()` returns the chosen contact by id, and reading its details goes through the contact store, which needs Contacts permission. So the first tap on Pick from contacts shows the iPhone prompt (on iOS 18, "Select Contacts" shares only some). It's still only the picked contact that is read and copied; a refusal shows how to allow it, and typing always works. Recorded in RUNBOOK.
- The People page is a pushed page, not a tab, so adding uses a header **+** (like the native pattern) instead of a floating button.
- The new-person form doesn't open the keyboard on its own, so **Pick from contacts** is the first thing seen.
- Avatar colours: six background tints (`avatar-1..6`) with the normal `ink` text, each tested at 4.5:1 in both themes, instead of separate text colours.
- The Call / Message / Email and Talked today buttons use the `compact` Button size added for the theme picker fix.
