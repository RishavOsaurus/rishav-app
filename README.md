# The Rishav App

A private personal app for Android and iOS that brings tasks, goals, habits, money, documents, notes and journal together in one place. It's built for one owner. The full product spec is in [`docs/initial_docs.md`](docs/initial_docs.md).

> **Status:** Phase 1 (foundation), 2a (tasks), 2b (goals, resolutions, habits) and 2c (people and birthdays) built. The Plan tab has tasks with steps, repeats, priorities and phone reminders, projects, Today / Upcoming / Calendar views and search; habits with schedules, counts, streaks, a 12-week grid and daily reminders; goals with steps or a number; yearly resolutions and a year review. People keeps the people who matter with their birthdays, anniversaries and other dates, reminding you the day before and on the day. Any reminder can be an alarm that rings until you answer it (installed iPhone app). Home shows today's tasks and habits, this month's goals and upcoming birthdays. Everything works offline and is backed up to Supabase, with restore on a new phone. Money, documents and the vault come later.

## Requirements

- [Node.js](https://nodejs.org/) (LTS) and npm
- The **Expo Go** app on your phone (App Store / Play Store)
- A [Supabase](https://supabase.com) project

## First-time setup

1. **Install:** `npm install`
2. **Supabase database:** in your project's SQL Editor, run each file in `supabase/migrations/` in name order (`20261215000001_…`, `20261216000001_…`, `20261216000002_…`, `20261217000001_…`, `20261218000001_…`, `20261219000001_…`).
3. **Lock down sign-ups:** Authentication → Sign In / Providers → turn off "Allow new users to sign up".
4. **Your account:** Authentication → Users → Add user → Create new user (tick "Auto Confirm User").
5. **Check the privacy rules:** run `supabase/tests/rls-check.sql` in the SQL Editor ("Run without RLS" if asked). All 35 rows should say PASS.
6. **Settings:** copy `.env.example` to `.env` and fill in the Project URL and the **publishable** key (Project Settings → Data API / API Keys). Never use the secret key; `.env` is never committed.

## Run it

```bash
npx expo start
```

Scan the QR code with the Camera app (iPhone) or Expo Go (Android). After changing `.env`, restart with `npx expo start --clear`.

Reminders are local notifications: they work in Expo Go and need no push setup. The app asks for notification permission the first time you add a reminder (to a task or a habit). Alarms ring only in the installed app on iOS 26 or newer, and ask for their own permission the first time you choose one; in Expo Go they arrive as notifications.

Dates can be shown and picked in the Nepali calendar (Bikram Sambat): Profile → Calendar. The Nepali calendar covers 2000–2090 BS (1943–2034); outside that, dates show in AD.

In Expo Go the app lock uses your phone's passcode instead of Face ID (iOS only allows Expo Go itself to use Face ID). Problems and fixes are in [`RUNBOOK.md`](RUNBOOK.md).

## Checks

```bash
npx tsc --noEmit    # typecheck
npx expo lint       # lint
npx jest            # all tests
npx jest path/to/file.test.ts   # one test file
```

## Installing on phones

**iPhone:** GitHub builds the app on one of its Macs (Actions → **Build iPhone app** → **Run workflow**) and puts `TheRishavApp.ipa` on the [Releases page](https://github.com/RishavOsaurus/rishav-app/releases). SideStore installs it with a free Apple ID. Small changes then arrive through **Send update**, without reinstalling. Step-by-step guide: [`RUNBOOK.md`](RUNBOOK.md#the-installed-app-iphone).

**Android:** not set up yet.

## Licence

MIT. See [LICENSE](LICENSE).
