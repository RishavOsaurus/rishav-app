# Spec: Phase 2c — People and Birthdays

Source: `intent/phase-2c-people-birthdays.md` · PRD `docs/initial_docs.md` §5, §6.7, §10, §12 · 2026-12-16

## Problem

The owner has no private place for the people who matter: how to reach them, their birthday, and dates like anniversaries. Birthdays get missed because nothing warns ahead, and the phone's contacts are cluttered and hold no notes, relationship or "last in touch".

## Goals

1. Keep a private directory of people with the PRD's fields (photo excepted).
2. Track birthdays and other important dates that repeat every year, with age or years where known.
3. Remind the owner the day before and on the day.
4. Show what's coming up on Home, with a People page behind it.
5. Optionally fill a new person in from the phone's contacts, never requiring access to them.
6. Keep all of it local-first, backed up to Supabase and restorable, like tasks and habits.

## Non-goals

- Photos (with Documents, Phase 4); until then, an initials circle.
- Links from people to tasks, goals, documents or money; gift ideas; an interaction timeline; "haven't talked in a while" nudges.
- Writing to, syncing with or staying linked to the phone's contacts; reading the whole address book.
- Alarm-style reminders and a changeable reminder time (the next round).
- Custom categories; sharing; anything on the deferred list (§16).
- Multi-device editing and conflict resolution (Phase 6).

## User stories

1. As the owner, I open Home and see whose birthday is coming up, and how old they'll be.
2. As the owner, my phone tells me the day before a birthday so I can plan, and again on the day.
3. As the owner, I add a friend by typing, or by picking them from my contacts so I don't retype the number.
4. As the owner, I open a person and tap to call or message them, then mark that we talked today.
5. As the owner, I keep my parents' wedding anniversary and a friend's name day with their people, and get reminded of those too.
6. As the owner, I search my people by name and browse them by category.

## Acceptance criteria

**People**
- [ ] A person has a name (1–100 characters) and optionally:
  - a relationship (free text, up to 50)
  - a category (Family, Friends, Work or Other; default Other)
  - a phone number and an email (the email must look like an email)
  - notes (up to 5,000)
  - a birthday (day and month, with an optional year)
  - a "last in touch" date
- [ ] A person's page shows everything set, with a pen to edit.
  - Phone opens the phone's call or message app; email opens the mail app.
  - **Talked today** sets "last in touch" to today; a past date can also be picked (never a future one).
- [ ] People can be edited and deleted (with confirmation). Deleting removes their dates and reminders.
- [ ] The People page lists everyone alphabetically, with a search by name or relationship and a category filter, and a designed empty state.

**Dates and reminders**
- [ ] A birthday or important date is a calendar day (day and month, optional year), never shifted by time zones.
- [ ] A person can have any number of important dates: an anniversary, or a custom date with a name (1–60 characters).
- [ ] Each repeats every year.
  - With a year known, a birthday shows the age they're turning and an anniversary shows the number of years.
  - Without a year, those are simply left out.
  - A 29 February date falls on 28 February in non-leap years.
- [ ] **Upcoming** lists the next occurrence of every birthday and date, nearest first. Today counts as upcoming all day. Each entry is labelled "Today", "Tomorrow", or the weekday and date with "in N days".
- [ ] **Reminders:**
  - Each birthday and date notifies at 9:00 local time the day before and at 9:00 on the day, with the app closed.
  - A switch per person, and per date, turns them off.
  - Changing or deleting a person or date updates or cancels its notifications.
  - They share the phone's limit with task and habit reminders, nearest first.
  - Tapping one opens the person.

**Pick from contacts**
- [ ] On the new-person form, **Pick from contacts** opens the phone's contact chooser.
  - The chosen contact's name, first phone number, first email and birthday fill the form, and the owner can still edit them before saving.
  - Nothing is saved until they tap Save, and nothing stays linked.
- [ ] The app never reads the address book in the background, never uploads it, and works fully if the owner never uses or allows this.
  - If the phone needs permission and it's refused, a short message explains how to allow it.

**Placement**
- [ ] Home shows **Upcoming birthdays**: the next 30 days, at most 5 entries, with a **See all** link to the People page.
  - When nothing is coming up, it shows a quiet line.
  - When there are no people yet, it shows an invitation to add someone.
- [ ] Person pages and forms follow the same pattern as tasks, habits and goals (read page, pen opens the edit form, new and edit forms are modals).

**Backup and restore**
- [ ] New tables save locally first, work offline, upload through the outbox, and restore on a fresh install. The restore offer counts people.
- [ ] New cloud tables have owner-only RLS, and a date can only belong to its owner's person. `supabase/tests/rls-check.sql` is extended to check both.

**Quality**
- [ ] Screens follow the design system in light and dark; VoiceOver labels, 44 pt targets and large text work on every new screen. The initials circle has a colour that stays the same for a person and readable text in both themes.
- [ ] Tests cover:
  - next-occurrence, age and years, including 29 February, year ends and today
  - reminder times, the on/off switches, and cancellation on edit and delete
  - upcoming ordering and the 30-day window
  - contact-to-form mapping with missing fields
  - upload order and restore of the new tables
  - the main screens end to end
