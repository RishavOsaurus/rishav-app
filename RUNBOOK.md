# Runbook

How to run The Rishav App, its settings, and fixes for problems we've hit.

## What runs where

| Part | Where | Notes |
| --- | --- | --- |
| The app | Your phone, in Expo Go (dev) | Started from this computer with `npx expo start` |
| Local database | On the phone (`rishav.db`, SQLite) | Created and migrated automatically on launch |
| Sign-in and cloud data | Supabase (your project) | Schema in `supabase/migrations/`; privacy check in `supabase/tests/rls-check.sql` |
| Cloud backup | Phone → Supabase tables `projects`, `tasks`, `subtasks`, `task_reminders`, `goals`, `milestones`, `habits`, `habit_logs`, `resolutions`, `resolution_habits`, `people`, `important_dates` | Every change is queued on the phone (`sync_outbox`) and uploaded at start, 1.5 s after changes, on returning to the app and when the connection returns |
| Reminders | The phone's own notification system | Task reminders, habit reminders (one per due day, 7 days ahead) and birthday/date reminders (9:00 the day before and on the day, next occurrence only) share the nearest 60 slots; rescheduled at start, on returning to the app and after every change |

## Settings (`.env`, never committed)

Copy `.env.example` to `.env` and fill in:

| Name | Where to find it |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → Data API (or the Connect button): `https://….supabase.co` |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys: the **publishable** key (`sb_publishable_…`) |

Never use the secret / `service_role` key: the app refuses to start with one.
After changing `.env`, restart with `npx expo start --clear`.

## Start

1. `npm install` (first time, or after pulling changes)
2. `npx expo start`
3. Scan the QR code with the iPhone camera (opens Expo Go)

## Health checks

- The Expo terminal logs `[db] up to date at version N` (or `[db] migrated …`) on launch.
- Signed out: the app shows only the sign-in screen. Signed in: it opens on Home and Profile shows your email.
- App lock: on launch, and after more than a minute away, the app is covered until Face ID or the passcode unlocks it.
- Supabase: running `supabase/tests/rls-check.sql` in the SQL Editor shows 34 × PASS.
- Backup: Profile → Backup says "Everything is backed up." Rows appear in Supabase → Table Editor → `tasks`.
- Reminders: a reminder 2 minutes ahead fires with the app closed.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| "Something went wrong … Supabase settings need fixing in your .env file" | `.env` missing, a value empty, or a wrong key | Fill `.env` as above, then `npx expo start --clear` |
| ".env … is a SECRET key" | The secret / service_role key was pasted | Use the publishable key, and rotate the secret key in Supabase |
| Sign-in says "That email and password don't match" for the right password | Account typo, or created without **Auto Confirm User** | Check Supabase → Authentication → Users; confirm the user |
| `ImageBackground` warning in the terminal | NativeWind remaps a deprecated component | Fixed by `patches/react-native-css-interop+0.2.7.patch` (re-applied on `npm install`) |
| SQL Editor asks "Run with / without RLS" for the check script | The check's temporary results table | Choose "Run without RLS"; it holds no data |
| Expo Go asks for the iPhone passcode instead of Face ID | iOS only lets Expo Go itself use Face ID | Expected in Expo Go; real Face ID works in the installed app build |
| "App lock is off" on launch | The phone has no passcode set up | Set a passcode in iPhone Settings → Face ID & Passcode |
| Profile → Backup says "N changes waiting. The cloud refused it (relation "public.tasks" does not exist)" | The Phase 2a migration hasn't been run in Supabase | Run `supabase/migrations/20261216000001_plan_tables.sql` in the SQL Editor, then tap **Back up now** |
| Profile → Backup says "Couldn't reach the internet" | No connection | Nothing to do: changes stay on the phone and go up when you're back online |
| Profile → Backup says "The cloud refused the sign-in" | Session expired or the RLS rules changed | Sign out and in again; re-run `rls-check.sql` |
| Reminders never show | Notifications off for Expo Go (or the app) | iPhone Settings → Notifications → Expo Go → Allow. The task screen shows a warning while they're off |
| A reminder shows late or not at all with the phone in Low Power / Focus mode | iOS holds notifications in some Focus modes | Allow Expo Go (the app) in that Focus mode |
| New phone shows no tasks | Restore wasn't accepted at first launch | Profile → Backup → **Restore from backup** |
| "Pick from contacts" asks for Contacts access | Reading the chosen contact goes through the phone's contact store, which needs permission once | Allow it, or on iOS 18 choose **Select Contacts** to share only some. The app copies only the contact you pick; nothing else is read |
| A Nepali date shows in AD, or the picker says it's outside the Nepali calendar range | The BS month table (from `nepali-date-converter`) covers 2000–2090 BS only | Expected for dates before 14 Apr 1943 or after mid-April 2034. Updating the package (`npm install nepali-date-converter@latest`) brings newer years when they're published |
| A Nepali birthday or BS repeat lands a day early in some years | That BS month has fewer days that year (e.g. Asar 31 instead of 32) | By design: it falls on the month's last day |
| "Contacts not allowed" when picking | Contacts access was refused | iPhone Settings → Expo Go (later: The Rishav App) → Contacts → allow. Typing people in always works |
| A birthday reminder doesn't show weeks ahead in the phone's list | Only the nearest 60 reminders are booked; later ones are booked as earlier ones pass | Nothing to fix: it's booked well before the day |
| Habit reminders stopped after a long time away | Habit reminders are scheduled 7 days ahead and topped up whenever the app opens | Open the app once; they're rescheduled straight away |
| A habit reminder came although it's done | It was ticked on another screen while the app was closed, or after the reminder had already fired | Ticking in the app cancels that day's reminder immediately; nothing to fix |
| Terminal warns "expo-notifications … Push notifications … removed from Expo Go" / "not fully supported in Expo Go" | Expo Go can't do **push** (server-sent) notifications | Harmless: reminders are **local** notifications, which work in Expo Go. Gone in the installed app |
