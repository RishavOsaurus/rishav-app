# Runbook

How to run The Rishav App, its settings, and fixes for problems we've hit.

## What runs where

| Part | Where | Notes |
| --- | --- | --- |
| The app | Your iPhone, installed with SideStore | Works with this computer off. See **The installed app** below |
| The app, for testing | Your phone, in Expo Go (dev) | Started from this computer with `npx expo start` |
| iPhone builds and updates | GitHub Actions (`.github/workflows/`), started by hand | Builds go to the Releases page; updates go through Expo (channel `live`) |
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

### Settings on GitHub

The builds can't see `.env`, so the same values are saved on GitHub: the project's **Settings → Secrets and variables → Actions → New repository secret**. GitHub hides them, even from you.

| Name | What it is |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | The same as in `.env` |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The same as in `.env` (the publishable key, never the secret one) |
| `EXPO_TOKEN` | expo.dev → Account settings → Access tokens. Only **Send update** uses it |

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

## The installed app (iPhone)

### First install

You need this PC, a cable, Wi-Fi, and an iPhone with a passcode.

1. On the PC, install **iTunes** from Apple's website, then **iloader** (the `.msi`) from the [SideStore guide](https://docs.sidestore.io/docs/installation/install).
2. On the iPhone, install **LocalDevVPN** from the App Store, open it, tap **Connect** and allow the VPN. It only talks to your own phone.
3. Plug the iPhone in and tap **Trust**. In iloader, sign in with your Apple ID and choose **Install SideStore (Stable)**.
4. On the iPhone: Settings → General → **VPN & Device Management** → your Apple ID → **Trust**. Then Settings → Privacy & Security → **Developer Mode** → on (the phone restarts).
5. Open SideStore, sign in, and in **My Apps** tap **7 DAYS** once to finish its setup.
6. In Expo Go, open Profile → Backup and check that it says **Everything is backed up**.
7. In Safari on the iPhone, open the [Releases page](https://github.com/RishavOsaurus/rishav-app/releases) and download `TheRishavApp.ipa`.
8. In SideStore → **My Apps**, tap **+** and choose the file.
9. Open The Rishav App, sign in, and accept the restore. Allow notifications when it asks.

From now on, use Expo Go only for testing. Both apps would remind you otherwise: iPhone Settings → Notifications → Expo Go → off.

### A new build

Do steps 7 and 8 again, over the app that's there. **Don't delete the old app first**: that erases what's on the phone (the cloud backup stays).

### Nightly refresh

A free Apple ID signs apps for 7 days, so the phone renews them every night. In the **Shortcuts** app:

1. New shortcut with these actions in order: LocalDevVPN **Connect** → **Open URL** `sidestore://` → **Wait** 10 seconds → SideStore **Refresh All Apps** → LocalDevVPN **Disconnect**.
2. Automation → **Time of Day**, every day, at a time the phone is on Wi-Fi → **Run Immediately** → that shortcut.
3. The next morning, SideStore → My Apps should show **7 DAYS** again.

### Sending a small change

GitHub → Actions → **Send update** → **Run workflow**. Then open the app, close it fully, and open it again. Profile → About shows when the running update was published.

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
| The installed app won't open ("no longer available" or it closes at once) | The 7 days ran out | Turn on LocalDevVPN, open SideStore → My Apps → refresh. If SideStore won't open either, install it again with iloader. Don't delete The Rishav App |
| SideStore can't refresh, often after an iPhone update | The link between the phone and SideStore (the pairing file) expired | Plug into the PC, open iloader → **Delete Stored Pairing**, tap Trust, then **Manage Pairing File** → **Place** next to SideStore |
| The nightly shortcut fails but refreshing by hand works | Reported on iOS 27 | Keep the `sidestore://` step and make the wait longer; refresh by hand meanwhile |
| SideStore says there are too many apps | A free Apple ID allows 3 apps at once, SideStore included | Remove another sideloaded app |
| **Send update** stops with "The iPhone side of the app changed" | The change needs a new build | Run **Build iPhone app** and install it |
| A build stops at "Check the Supabase settings" | A GitHub secret is missing or holds the wrong key | See **Settings on GitHub** |
