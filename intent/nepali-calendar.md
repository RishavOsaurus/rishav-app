# Intent: Nepali calendar (Bikram Sambat) alongside AD

Source: owner (Rishav), 2026-12-16, in conversation after Phase 2c.

## Where this sits

The owner added this after 2c and placed it before alarm-style reminders: 2a, 2b, 2c (done) → **Nepali calendar** → alarm-style reminders → installed app.

## Problem

The owner lives by the Nepali Bikram Sambat (BS) calendar, but the app only knows the Gregorian (AD) calendar. Every date the owner sees or picks is in AD, so they convert in their head. Birthdays and other dates that are kept by the BS calendar fall on a different AD day every year, so the app reminds on the wrong day.

## Proposed outcome

When this is done, the owner can:

1. **Choose a default calendar in Profile:** BS or AD. The app shows dates in that calendar everywhere: Home, Today, Upcoming, the Calendar month, task, habit, goal and person pages, and notification text.
2. **Pick dates in either calendar.** Every date picker (due dates, reminders, goal dates, birthdays and other dates, last in touch) opens in the default calendar and can switch to the other one for that pick.
3. **See the other calendar too, small, where it helps:** in the Calendar month (each day shows the other date small), and on date pickers (the matching date in the other calendar). For example, "Poush 1" with "16 Dec" underneath.
4. **Keep yearly dates in their own calendar.** When adding a birthday, anniversary or other date, the owner chooses BS or AD. A BS birthday comes round on the same BS day every year (a different AD day), with age counted in BS years. Upcoming, reminders and the day-before notice follow it.
5. **Write BS dates in English letters:** "Poush 1, 2083", "Mon 1 Poush", the months Baisakh, Jestha, Asar, Shrawan, Bhadra, Asoj, Kartik, Mangsir, Poush, Magh, Falgun and Chaitra.

## Affected users and systems

- **User:** the owner only, on iPhone (Android must work).
- **Systems:**
  - A BS ↔ AD date conversion with a table of BS month lengths (BS can't be computed by formula). Either a small maintained library or a table kept in the app, to be decided in the plan.
  - Every date label and the Calendar month grid in Plan, growth, people and Home.
  - Date pickers: a custom BS picker, because the phone's own picker only does AD.
  - Profile: a new setting, saved on the phone like the theme.
  - People: important dates gain a calendar choice (a protected local migration, a Supabase migration and an RLS-check update).
  - Possibly task repeats (see open questions).
  - Reminder bodies ("Due Mon 1 Poush").

## Constraints

- **Stored data keeps its current meaning.** Due dates stay local `YYYY-MM-DD` AD days and instants stay UTC. BS is a way of showing and picking them, so the backup, restore and existing rows don't change. Only yearly dates (and maybe repeats) need to know their calendar.
- **Conversion must be exact for every day in range.** It must be tested against known reference dates (for example New Year 2083 BS), cover at least the years the app can reasonably meet (about 2000–2100 BS), and say plainly when a date is outside the table.
- Additive, reversible migrations; owner-only RLS; no new dependency without the constitution check (maintained, permissive licence, latest stable).
- Accessible: the BS picker needs VoiceOver labels, 44 pt targets and large text, in light and dark.
- Nothing from the deferred list.

## Decisions (owner, 2026-12-16)

- Build it now, before alarm-style reminders.
- BS dates in English letters ("Poush 1, 2083").
- Each yearly date (birthday, anniversary, other date) picks its own calendar.
- Show the other calendar small where it helps (Calendar month, pickers).

## Out of scope

- Nepali script and Nepali digits (could become a setting later).
- Nepali festivals, public holidays or tithi (lunar days). These need a separate data source each year.
- Changing how dates are stored or backed up.

## Open questions

1. **Monthly and yearly task repeats in BS.** Should "every month on the 15th" follow BS months when the task was set in BS? Proposal: yes. A repeat remembers the calendar it was made in, and a BS monthly repeat lands on the same BS day, moved back to the month's last day when a month is shorter. Daily and weekly repeats are the same in both calendars.
2. **Weeks.** Weeks still run Monday to Sunday for habits. Proposal: keep that. Nepal's week starting on Sunday could become a separate setting later if wanted.
3. **The Calendar month in BS.** Proposal: when BS is the default, the month view pages through BS months (Poush 2083 …) with the AD date small in each cell.
4. **Library or own table.** Proposal: decide in the plan after checking the maintained options. Prefer a small, permissively licensed library with a tested table; otherwise keep a table in the app with tests against reference dates.
