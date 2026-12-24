# Spec: more on the calendar (holidays, birthdays, finished tasks)

2026-12-24. Asked for by the owner. A small addition to the Plan → Calendar tab.

## Goals

1. Nepali public holidays show in the month (red day number, like a paper patro) and by name when the day is chosen.
2. Birthdays and other yearly dates of people show on their day, past and future.
3. Days with finished tasks are marked too, not only days with open ones.

## Decisions

- **Source:** the government's holiday notice for 2083 BS (Nepal Gazette, vol. 75, no. 67, 18 Falgun 2082). Dates were compared across four published copies of it.
- **Festival dates for 2084 are not guessed.** The notice comes out around Falgun. Until it's added, 2084 onwards shows only holidays with a fixed date, and the calendar says so.
- A holiday for some people or places (Kathmandu Valley, women, schools) is listed with who it's for, and doesn't turn the number red.
- Eid and other days without a date in the notice are left out.
- Cells stay quiet: one number and at most three small dots, with a short key underneath.

## Non-goals

Tithi, Saturdays in red, holiday reminders, holidays in the date pickers, a download of new lists.

## Every year

When the new notice is out (Falgun), add the year to `src/lib/calendar/holidays.ts` and send an update.
