# Plan: Nepali calendar (Bikram Sambat) alongside AD

Spec: `specs/nepali-calendar/spec.md` · Intent: `intent/nepali-calendar.md` · 2026-12-16

## Context

The owner lives by the Nepali BS calendar, but the app only knows AD. This round adds:
- a **Calendar** setting in Profile (BS or AD, default AD)
- every date shown in the chosen calendar
- a new date picker that works in both calendars and shows the other one small
- a BS month view
- yearly dates, repeats, goals and resolutions that remember the calendar they were made in

Stored dates keep their meaning: local `YYYY-MM-DD` AD days and UTC instants. BS is a layer for showing and picking dates. Only things that recur, or that belong to a month or year, store a `calendar` marker.

## Owner decisions

- English letters: "Poush 1, 2083" and "Mon 1 Poush". Months: Baisakh, Jestha, Asar, Shrawan, Bhadra, Asoj, Kartik, Mangsir, Poush, Magh, Falgun, Chaitra.
- Each yearly date picks its own calendar.
- Show the other calendar small where it helps.
- Goals and resolutions follow BS when BS is the default; each remembers the calendar it was made in.
- **Two parts with a check-in between.** Each part is built without stopping, except for protected-file copies or Supabase.

## The conversion

- **Data**: `nepali-date-converter` 3.4.2, as a runtime dependency (checked live).
  - MIT, no dependencies, updated 2026-10, 91 years of tables (2000–2090 BS; 1 Baisakh 2000 = 14 Apr 1943).
  - Only its `dateConfigMap` (BS month lengths) is used. Its `Date`-based conversion is not, because that reads the phone's time zone.
  - Why a library: the month lengths are published data, and Nepal revises future years. A maintained package brings those updates, and nobody has to retype 1,092 numbers by hand.
- **`src/lib/calendar/bs.ts`** (pure, our own arithmetic on `LocalDate` strings):
  - It builds cumulative day counts once from `dateConfigMap`, mapped to our month names (the library spells Asoj "Aswin").
  - `adToBs(date): BsDate | null` and `bsToAd({year, month, day}): LocalDate | null`.
  - `bsDaysInMonth(year, month)`, `addBsMonths(bs, n, anchorDay)` (clamps to the month's last day), `BS_FIRST`/`BS_LAST`, `BS_MONTHS`.
  - Out of range returns null. Callers show "outside the Nepali calendar range" and never a wrong date.
- **`src/lib/calendar/format.ts`**: `formatDate(date, cal, style)`.
  - Styles: `weekdayDayMonth` ("Mon 1 Poush" / "Wed 16 Dec"), `dayMonth`, `dayMonthYear` ("Poush 1, 2083" / "16 Dec 2026"), `monthYear` ("Poush 2083"), `long` (Home: "Tuesday, 1 Poush").
  - AD output stays exactly as today's labels.
- **`src/lib/calendar/preference.ts`**: `CalendarKind = 'ad' | 'bs'`.
  - Stored with `expo-sqlite/kv-store` (key `calendar-preference`), like `src/theme/preference-storage.ts`. It has a sync load for non-React code (reminder text).
  - A small Zustand store `useCalendar()` gives `{ calendar, setCalendar }`.
  - Changing it calls `notifyLocalChange()` so the notification text is rewritten.

## Part 1: show and pick dates in BS

1. **Conversion and formatting**: the three files above.
   - Table tests:
     - known 1 Baisakh dates (2000 → 1943-04-14, 2080 → 2023-04-14, 2081 → 2024-04-13, 2082 → 2025-04-14, 2083 → 2026-04-14)
     - today, 16 Dec 2026 = Poush 1, 2083
     - the first and last day of every month in range
     - a full round trip over every day in range
     - a sample cross-check against the library's own `NepaliDate` (in tests only, never in app code)
     - out of range returns null
   - Format tests in both calendars.
2. **Thread the calendar through the labels.**
   - Each pure label function gains a last parameter `cal: CalendarKind = 'ad'`, so existing tests and behaviour stay unchanged.
   - The functions:
     - `relativeDayLabel` and `dueLine` (`src/features/plan/domain/grouping.ts`)
     - `formatToday` (`src/features/home/greeting.ts`)
     - heatmap `dayName` (`src/features/growth/domain/stats.ts`)
     - people `annualLabel` and `whenLabel` (`src/features/people/domain/labels.ts`)
     - the habit screen's week labels
     - goal date lines
   - Components pass `useCalendar().calendar`. Reminder bodies (`reminders-repo.ts` → `dueLine`) read the stored preference.
   - "Today", "Tomorrow" and weekday names are unchanged.
3. **Profile → Calendar**: a picker like `ThemePicker` (`src/features/profile/theme-picker.tsx`) with two options, "Nepali (BS)" and "English (AD)", using the `compact` Button size.
4. **`CalendarGrid`** (generalised from `src/features/plan/components/month-calendar.tsx`):
   - It renders a month of either calendar, Monday first.
   - Each cell shows the main day number, with the other calendar's day small underneath.
   - The spoken label gives both: "Monday 1 Poush 2083, 16 December 2026, 2 open tasks".
   - BS month days come from `bsToAd(year, month, 1)` plus the month length.
   - `MonthCalendar` and the Calendar tab use it. The tab pages through months of the default calendar. Task counts still come from the visible AD range.
5. **`DateField`** (new, `src/components/date-field.tsx`). It replaces every date-mode `DateTimeField`.
   - A row shows the label and the value in the default calendar, with the other calendar small.
   - Tapping it opens an inline panel with **BS | AD** pills (starting on the default) and the `CalendarGrid`.
   - The month header has ‹ ›, and a year stepper with a typed year for jumping decades (for birthdays).
   - Invalid days can't be chosen.
   - Used by `OptionalDateField`, `WhenField`, the reminder editor's date (its time stays the native time picker), and "last in touch".
   - `AnnualDateField` is handled in part 2. The native date-mode `DateTimeField` remains only for time.
6. **Tests, part 1**:
   - conversion and format units
   - the label functions in BS
   - a screen test with BS as default (Home date, the Calendar header "Poush 2083", a task due date shown in BS, picking a due date in BS through `DateField` and seeing it saved as the right AD day)
   - Profile switching

→ **Check-in**: the owner tries part 1 on the phone.

## Part 2: things that recur or belong to a month or year

7. **Migrations** (protected; drafted for the owner):
   - Local `0005`:
     - `important_dates`: add `calendar` (`'ad'`/`'bs'`, default `'ad'`), and widen `day` to 1–32, because BS months reach 32. SQLite can't change a CHECK, so this rebuilds the table inside the migration: create the new table, copy every row, drop the old one, rename, and recreate the indexes, including one-birthday-per-person.
     - `goals` and `resolutions`: `ADD COLUMN calendar TEXT NOT NULL DEFAULT 'ad' CHECK (calendar IN ('ad','bs'))`.
   - Supabase `20261219000001_calendar_columns.sql`: add the same columns with default `'ad'`, and replace `important_dates_day_check` with 1–32.
   - Existing rows become `'ad'`, so nothing changes for them.
   - `rls-check.sql` still passes, plus one check that a BS date with day 32 saves.
8. **Yearly dates** (`src/features/people/domain/annual.ts`):
   - `nextOccurrence`, `yearsAt`, `latestPastYear` and `isValidAnnualDay` take the date's calendar.
   - BS: today → BS year; that BS month/day, clamped to the month's length that year, → AD. A day-32 date falls on the month's last day. Age is in BS years.
   - Upcoming, the person page, and the 9:00 reminders (`person-reminders.ts`) follow it.
   - The schema accepts BS days up to 32, and per-year lengths when the year is known.
   - `AnnualDateField` gets BS | AD pills (starting on the default), uses `DateField`'s grid in year-optional mode, and keeps **Year unknown**.
   - Picked contacts are `'ad'`.
9. **Task repeats**:
   - `RecurrenceRule` monthly and yearly gain an optional `calendar: 'bs'`. It's stored in the existing JSON, so no migration; a missing value means AD.
   - `nextDue` steps BS months with `addBsMonths` using the BS anchor day.
   - The repeat field sets `calendar` from the default when a monthly or yearly repeat is chosen. `describeRecurrence` gives "Every month (BS)".
   - The task screen shows the repeat with its calendar.
10. **Goals and resolutions**:
    - `periodFor(timeframe, today, cal)`: in BS the period is BS `YYYY-MM` or `YYYY`, stored with the goal's `calendar`.
    - `goalGroup` compares in the goal's own calendar. A resolution's `year` is a BS year when `calendar='bs'`.
    - New goals and resolutions take the default calendar.
    - The year review for a BS year covers the AD date range of that BS year (resolutions with that year and calendar, goals finished in that range, habit rates over that range). The year switcher is labelled in the default calendar.
11. **Tests, part 2**:
    - BS yearly dates: next occurrence across the BS year end, Chaitra into Baisakh, day 32 clamping, age.
    - BS monthly repeat across 29/30/31/32-day months.
    - Goal and resolution periods in BS.
    - Migration 0005 on a database holding 2c rows: rows kept, calendar `'ad'`, day 32 accepted.
    - Upload and restore with the new columns.
    - A screen test adding a BS birthday and seeing the right Upcoming and age.
12. **Close**: README and RUNBOOK (the setting, range 2000–2090 BS, run order and PASS count), the CLAUDE.md Architecture line for `src/lib/calendar/` (drafted for the owner), plan.md "Changes during build", `/review`, the report and the device checklist.

## Execution mode

**chunked, in two parts** (owner's choice): each part is built in batch, with a check-in after part 1. Run tsc, lint, jest and prettier after each step. Stop for protected-file copies or Supabase, a blocker, or the same approach failing twice.

## Risks

- **Conversion correctness**: one wrong month length shifts every date after it. Covered by the round trip, reference dates and the cross-check with the library.
- **Missed label sites**: one AD date left on screen in BS mode. A grep for `toLocaleDateString` and raw `parts(` formatting at the end, plus the BS screen test. The defaults keep AD behaviour, so nothing breaks while a site is still being moved over.
- **Picker usability at large text**: the grid has 7 columns. Cells keep 44 pt by using the full width; the small second-calendar number has a font-scale cap.
- **The table rebuild in migration 0005** is the riskiest database step. It runs in one transaction with the migration runner, and the test checks it on a database holding 2c data.
- **Data range**: 2090 BS ends in 2034 AD. Dates beyond it work only in AD; the picker disables BS for them and says why.

## Constitution check

- **Rule 5**: migration 0005 plus `index.ts`, the Supabase migration and CLAUDE.md are drafted in the scratchpad; the owner copies each in.
- **Rule 8**: one new dependency, `nepali-date-converter` (why: published BS month-length data; MIT; no dependencies; maintained; latest stable 3.4.2, checked live).
- **Rule 10**: additive columns with default `'ad'`. The table rebuild copies every row in one transaction and has a down note.
- **Rule 7**: label functions keep their AD default, so nothing changes until the setting is used.
- Project rules: no data leaves the phone except the existing backup; nothing deferred.
- No conflicts.

## Verification

- **Each step**: `npx tsc --noEmit`, `npx expo lint`, `npx jest`, `npx prettier --check .`.
- **Part 1 on the phone**:
  - Profile → Nepali (BS).
  - Home shows "…, 1 Poush". Today, Upcoming and task pages show BS. The Calendar shows "Poush 2083" with AD days small.
  - Pick a due date in BS, switch the picker to AD, and back.
  - A task reminder's text shows the BS date.
  - Switch back to AD: everything is as before.
- **Part 2 on the phone**:
  - Mum's birthday in BS shows the right AD day and age; tomorrow's BS date fires at 9:00.
  - A monthly BS repeat lands on the same BS day.
  - A BS month goal shows under "This month".
  - The year review for 2083.
- **Supabase**: run the migration; `rls-check.sql` returns all PASS.

## Changes during build

- Part 1: the old `src/features/plan/components/month-calendar.tsx` is gone. The Calendar tab and the new `DateField` share `src/components/calendar-grid.tsx`, and the calendar-aware month helpers live in `src/lib/calendar/month.ts`.
- Part 1: "Last in touch" can no longer be set to a future day: the grid greys out days after today.
- Owner feedback after part 1: the second calendar's number in every day cell made the grid too busy, so it was removed. Cells show only the day number and the task dot. The other calendar still appears in the month title's span, under the chosen day ("Poush 2, 2083 · 17 Dec 2026"), in the picker's value, and in VoiceOver labels.
- Owner feedback: the upcoming-birthday row was cramped by "Sun 5 Poush · in 19 days" on the right. It now shows a countdown on the right ("19 / days", or "Today" / "Tomorrow"), with the date as a third line under the name.
- Part 2: `AnnualDate.calendar` is optional (AD when absent), and `nextOccurrence` returns null past the end of the Nepali table; callers skip such dates. Pre-existing tests keep working unchanged.
- Part 2: the goal and resolution schemas take an optional `calendar`. The repos default it to AD and the screens pass the owner's calendar, so the parsed shape older tests check is unchanged. Editing a goal re-dates it in the owner's calendar only when its timeframe changes. A resolution keeps the calendar it was written in.
- Part 2: monthly and yearly repeats got a "Repeat by: Nepali months / English months" choice, not only the owner's default.
- Part 2: `rls-check.sql` gained check 34 (a BS date on day 32 backs up), so the expected result is 34 × PASS.
- Owner feedback: a birthday couldn't be picked in BS. The year box never applied a typed year, because the iPhone number pad has no Done key. The year control was also hidden while "Year unknown" was on, which it is by default. Now four typed digits jump straight to that year, and the year control always shows in the birthday picker. Choosing a year there turns "Year unknown" off.
