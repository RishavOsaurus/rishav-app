# The Rishav App

A private personal app for Android and iOS that brings tasks, goals, habits, money, documents, notes and journal together in one place. It's built for one owner. The full product spec is in [`docs/initial_docs.md`](docs/initial_docs.md).

> **Status:** every part of the spec is built except the deferred list (§16) and an Android build.

- **Home:** your day at a glance. Hide or reorder its blocks, add things in one tap, and search everything.
- **Plan:** tasks with steps, repeats, priorities and reminders; projects; a calendar with Nepali public holidays, birthdays and finished tasks; habits with streaks; goals, yearly resolutions and a year review; people and their birthdays.
- **Money (NPR):** accounts, income, expenses, transfers and refunds; split purchases, tags and receipts; bills, debts both ways, savings goals, budgets and reports.
- **Documents:** files and photos in private cloud storage, with folders, versions, academic details, expiry reminders and a trash.
- **Vault:** Markdown notes with collections and links, a journal with moods, memories on a timeline, and bookmarks.

Any reminder can be an alarm that rings until you answer it (installed iPhone app). Dates work in the English and Nepali calendars. Everything except document files works offline and is backed up to Supabase; **Sync now** also fetches changes from another phone. Profile exports all your data.

## Requirements

- [Node.js](https://nodejs.org/) (LTS) and npm
- The **Expo Go** app on your phone (App Store / Play Store)
- A [Supabase](https://supabase.com) project

## First-time setup

1. **Install:** `npm install`
2. **Supabase database:** in your project's SQL Editor, run each file in `supabase/migrations/` in name order. `20261224000003_…` also creates the private `documents` storage bucket.
3. **Lock down sign-ups:** Authentication → Sign In / Providers → turn off "Allow new users to sign up".
4. **Your account:** Authentication → Users → Add user → Create new user (tick "Auto Confirm User").
5. **Check the privacy rules:** run `supabase/tests/rls-check.sql` in the SQL Editor ("Run without RLS" if asked). All 48 rows should say PASS.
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
