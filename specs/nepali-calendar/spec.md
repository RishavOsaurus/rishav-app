# Spec: Nepali calendar (Bikram Sambat) alongside AD

Source: `intent/nepali-calendar.md` · owner request 2026-12-16 (after Phase 2c)

## Problem

The owner lives by the Nepali Bikram Sambat (BS) calendar, but the app only knows AD. Every date is shown and picked in AD, so the owner converts in their head. BS birthdays fall on a different AD day each year, so the app reminds on the wrong day.

## Goals

1. Show every date in the owner's default calendar (BS or AD), chosen in Profile.
2. Pick any date in either calendar.
3. Show the other calendar small where it helps.
4. Let yearly dates (birthdays, anniversaries, other dates) and monthly/yearly task repeats follow the calendar they were set in.
5. Keep stored data, backup and restore meaning exactly what they mean today.

## Non-goals

- Nepali script or digits; festivals, public holidays, tithi.
- A Sunday-first week (habits keep Monday to Sunday).
- Changing how existing dates are stored, or converting existing rows.
- Dates outside the conversion table's range in BS (they still work in AD).

## User stories

1. As the owner, I set BS as my default, and Today, Upcoming, the Calendar and every page show "Poush 1"-style dates.
2. As the owner, I pick a due date in BS, or switch the picker to AD when someone gives me an AD date.
3. As the owner, I glance at the Calendar month and see the AD date small under each BS day.
4. As the owner, I save Mum's birthday in BS, and every year I'm reminded the day before her BS birthday, with her age in BS years.
5. As the owner, I make a bill task repeat "every month on the 15th" in BS, and it lands on the 15th of each BS month.

## Acceptance criteria

**Conversion**
- [ ] Every day from 1 Baisakh 2000 BS to the end of the table converts BS ↔ AD exactly. Tests cover known reference dates, each month's first and last day, and a round trip over the whole range.
- [ ] A date outside the table gives a clear "outside the Nepali calendar range" message and never a wrong date.

**Default and display**
- [ ] Profile has a **Calendar** choice (BS or AD), saved on the phone and restored on launch. It defaults to AD, so nothing changes until the owner picks BS.
- [ ] With BS as default, every user-facing date uses it:
  - dates read "Mon 1 Poush", "Poush 1, 2083" and "1 Poush"
  - BS months are Baisakh, Jestha, Asar, Shrawan, Bhadra, Asoj, Kartik, Mangsir, Poush, Magh, Falgun and Chaitra
  - this covers Home, Today, Upcoming, the Calendar, search results, task, habit, goal and person pages, the year review, the heatmap's spoken labels and notification text
  - "Today", "Tomorrow" and weekdays are unchanged
- [ ] The Calendar month view pages through months of the default calendar. Each day shows its date in the other calendar small, and the spoken label gives both.

**Picking dates**
- [ ] Every date picker opens in the default calendar, with a one-tap switch to the other one for that pick.
  - It shows the matching date in the other calendar while picking.
  - It can't produce an invalid day (for example 32 in a 31-day BS month).
- [ ] The BS picker works with VoiceOver (each part labelled), large text, 44 pt targets, and light and dark.

**Yearly dates and repeats**
- [ ] A birthday, anniversary or other date stores which calendar it belongs to, and existing ones are AD.
  - A BS date comes round on the same BS day and month each year.
  - Its age or years count in BS years.
  - Upcoming, the 9:00 day-before and on-the-day reminders, and "Turns N" all follow it.
- [ ] A BS date whose day doesn't exist in some year (for example day 32) falls on that BS month's last day that year.
- [ ] A task's monthly or yearly repeat remembers the calendar it was set in.
  - A BS monthly repeat lands on the same BS day each month, moved to the month's last day when the month is shorter.
  - Existing repeats are AD. Daily and weekly repeats are unchanged.
- [ ] Contacts picked from the phone bring their birthday in as AD.

**Backup and privacy**
- [ ] New columns are added without changing existing rows, locally and in Supabase. Backup and restore carry them. `rls-check.sql` still passes.

**Quality**
- [ ] Tests cover conversion, labels in both calendars, BS yearly dates (age, missing day, year end), BS monthly repeats, and a screen test with BS as the default.
- [ ] Switching the default never changes saved data.
