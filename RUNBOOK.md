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
| Cloud backup | Phone → Supabase tables `projects`, `tasks`, `subtasks`, `task_reminders`, `goals`, `milestones`, `habits`, `habit_logs`, `resolutions`, `resolution_habits`, `people`, `important_dates`, `accounts`, `categories`, `transactions`, and for the rest of the app: `recurring_transactions`, `transaction_splits`, `budgets`, `savings_goals`, `savings_contributions`, `debts`, `debt_repayments`, `document_folders`, `documents`, `document_versions`, `collections`, `notes`, `journal_entries`, `memories`, `bookmarks` | Every change is queued on the phone (`sync_outbox`) and uploaded at start, 1.5 s after changes, on returning to the app and when the connection returns |
| Document files | Supabase Storage, private bucket `documents`, as `<your user id>/<document id>/<file id>` | 50 MB per file. Opened through a link that works for one minute. Never kept on the phone. The free Supabase plan holds 1 GB |
| Settings of Home, theme and calendar | On the phone only (`expo-sqlite/kv-store`) | Not backed up: a new phone starts with the usual ones |
| Reminders | The phone's own notification system | Task reminders, habit reminders (one per due day, 7 days ahead) and birthday/date reminders (the day before and on the day, 9:00 unless changed, next occurrence only), and bill, debt and document reminders share the nearest 60 slots; rescheduled at start, on returning to the app and after every change |
| Alarms | The iPhone's own alarm system (AlarmKit, iOS 26 or newer), installed app only | Reminders set to **Alarm**. The 20 soonest are set as alarms; the rest wait as notifications until they're among the 20. **Done** opens the app and ticks the task or habit. **Snooze** rings again after 10 minutes without the app, through `patches/react-native-alarm-scheduler+1.1.1.patch` |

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
- Supabase: running `supabase/tests/rls-check.sql` in the SQL Editor shows 48 × PASS.
- Backup: Profile → Backup says "Everything is backed up." Rows appear in Supabase → Table Editor → `tasks`.
- Reminders: a reminder 2 minutes ahead fires with the app closed.
- Documents: add a photo, open it, then look in Supabase → Storage → `documents`: the file is there.
- Export: Profile → Your data → **Export everything** opens the share sheet with a `.json` file.
- Alarms: a task reminder set to **Alarm**, 2 minutes ahead, rings with the phone locked and on silent. Snooze rings again 10 minutes later; Done ticks the task.

## The installed app (iPhone)

### First install

The app is installed and refreshed with **SideStore** (since 24 December 2026), on the iPhone itself, with its VPN on. If SideStore stops working, **AltStore Classic** (free, not the EU-only AltStore PAL) does the same through this PC, as on 22 December. Use only one of them for this app, always with the same Apple ID.

**With SideStore:** download `TheRishavApp.ipa` in Safari, turn the VPN on, then SideStore → **My Apps** → **+** → choose the file.

**With AltStore Classic, from nothing:**

You need this PC, a cable, Wi-Fi, and an iPhone with a passcode.

1. On the PC, install **iTunes**, Apple's **Bonjour Print Services** (https://support.apple.com/kb/DL999) and [AltServer](https://faq.altstore.io/altstore-classic/how-to-install-altstore-windows). The Microsoft Store iTunes doesn't include Bonjour, and without it AltStore can't find the PC.
2. Start **AltServer** as administrator. It has no window, only an icon near the clock.
3. Plug the iPhone in, unlock it and tap **Trust**. Keep iTunes open.
4. AltServer icon → **Install AltStore** → your iPhone → sign in with your Apple ID.
5. On the iPhone: Settings → General → **VPN & Device Management** → your Apple ID → **Trust**. Then Settings → Privacy & Security → **Developer Mode** → on (the phone restarts).
6. In Safari on the iPhone, download `TheRishavApp.ipa` from the [Releases page](https://github.com/RishavOsaurus/rishav-app/releases).
7. AltStore → **My Apps** → **+** → choose the file.
8. Open The Rishav App, sign in, and accept the restore. Allow notifications when it asks.

From now on, use Expo Go only for testing. Both apps would remind you otherwise: iPhone Settings → Notifications → Expo Go → off.

### A new build

Download the new `.ipa` in Safari and choose it in SideStore (**My Apps** → **+**, VPN on), over the app that's there. **Don't delete the old app first**: that erases what's on the phone (the cloud backup stays).

### Weekly refresh

A free Apple ID signs apps for 7 days. At least once a week, turn the VPN on and tap **Refresh All** in SideStore → My Apps. The PC isn't needed. Every 5 days leaves some room.

With AltStore Classic instead: the PC must be on with AltServer and iTunes running, and the iPhone on the cable. Refreshing over Wi-Fi never worked with the Microsoft Store iTunes; Apple's own iTunes download may fix that.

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
| New phone shows no tasks | Restore wasn't accepted at first launch | Profile → Backup → **Sync now** |
| Two phones show different things | Each phone sends its changes by itself but fetches only when asked | Profile → Backup → **Sync now** on both. The newest change of each item wins |
| "Files are kept online" when opening a document | No connection. Files are never kept on the phone | Connect and try again. The document's details work offline |
| "The file wasn’t uploaded" | No connection, or the `documents` bucket is missing | Check the connection. In Supabase → Storage there should be a private bucket `documents`; if not, run `supabase/migrations/20261224000003_document_tables.sql` |
| A file is in Supabase Storage but not in the app | The app was deleted in the middle of an upload | Safe to delete in Supabase → Storage. Otherwise the app clears unfinished uploads itself |
| Nepali text looks wrong in Excel | The file was opened in an older Excel as plain text | Excel → Data → From Text/CSV → File origin: UTF-8 |
| "Pick from contacts" asks for Contacts access | Reading the chosen contact goes through the phone's contact store, which needs permission once | Allow it, or on iOS 18 choose **Select Contacts** to share only some. The app copies only the contact you pick; nothing else is read |
| A Nepali date shows in AD, or the picker says it's outside the Nepali calendar range | The BS month table (from `nepali-date-converter`) covers 2000–2090 BS only | Expected for dates before 14 Apr 1943 or after mid-April 2034. Updating the package (`npm install nepali-date-converter@latest`) brings newer years when they're published |
| A Nepali birthday or BS repeat lands a day early in some years | That BS month has fewer days that year (e.g. Asar 31 instead of 32) | By design: it falls on the month's last day |
| An account's balance differs from the real one | Something wasn't added, or was added twice | Open the account → **Correct the balance**. The difference is noted and doesn't count as income or spending |
| An account can't be deleted | It has transactions | Pen → **Archive account**. Its history stays |
| Calendar shows few holidays after Baisakh | The government's list for the new year isn't in the app yet (published around Falgun) | Add the year to `NOTICES` in `src/lib/calendar/holidays.ts` from the Nepal Gazette notice, then send an update |
| "Contacts not allowed" when picking | Contacts access was refused | iPhone Settings → Expo Go (later: The Rishav App) → Contacts → allow. Typing people in always works |
| A birthday reminder doesn't show weeks ahead in the phone's list | Only the nearest 60 reminders are booked; later ones are booked as earlier ones pass | Nothing to fix: it's booked well before the day |
| Habit reminders stopped after a long time away | Habit reminders are scheduled 7 days ahead and topped up whenever the app opens | Open the app once; they're rescheduled straight away |
| A habit reminder came although it's done | It was ticked on another screen while the app was closed, or after the reminder had already fired | Ticking in the app cancels that day's reminder immediately; nothing to fix |
| Terminal warns "expo-notifications … Push notifications … removed from Expo Go" / "not fully supported in Expo Go" | Expo Go can't do **push** (server-sent) notifications | Harmless: reminders are **local** notifications, which work in Expo Go. Gone in the installed app |
| The installed app won't open ("no longer available" or it closes at once) | The 7 days ran out | VPN on, then SideStore → My Apps → **Refresh All**. If SideStore won't open either, install it again the way you did the first time. Don't delete The Rishav App |
| An alarm arrived as an ordinary notification | Alarms aren't allowed, or it was beyond the 20 soonest and the app hadn't been opened since | iPhone Settings → Apps → The Rishav App → allow alarms, then open the app once |
| Blank screen after pressing **Done** on a locked phone | The app started before the iPhone allowed it to read the saved sign-in | Fixed by `src/lib/locked-store.ts` (24 Dec 2026). On an older version, close the app fully and open it again |
| Snooze didn't ring again | The iPhone refused to set the next ring from the locked screen | Open the app: it sets the next ring itself if fewer than 10 minutes have passed. Note it for the next fix |
| Profile → Backup says the cloud refused a change (mentions `alert_style` or `remind_time`) | The alarm migration hasn't been run in Supabase | Run `supabase/migrations/20261224000001_alert_style.sql` in the SQL Editor, then tap **Back up now** |
| AltStore says **AltServer could not be found** | The PC isn't announcing itself: AltServer isn't running, Bonjour is missing, or the iPhone is on another network or a VPN | Install Bonjour (see First install), restart AltServer as administrator, turn VPNs off, and allow AltStore under iPhone Settings → Privacy & Security → Local Network. A cable helps |
| "Untrusted Developer" when opening the app | The iPhone hasn't approved your Apple ID as a developer | Settings → General → VPN & Device Management → your Apple ID → Trust |
| Apple sign-in fails with **-29004** in iloader or another tool | An Apple-side problem that hit several tools from 21 Dec 2026 | Not your password. Use AltServer. Don't retry many times (it can lock the Apple ID), and never paste "fixes" from comments into PowerShell |
| AltStore says there are too many apps | A free Apple ID allows 3 apps at once, AltStore included | Deactivate or remove another sideloaded app |
| The app in Expo Go looks empty | Since it was linked to the Expo account, Expo Go keeps its data in a new place | Expected: real data lives in the installed app. To see the old Expo Go data, start the server with the `app.json` from commit `9977cd0`, then put `app.json` back |
| **Send update** stops with "The iPhone side of the app changed" | The change needs a new build | Run **Build iPhone app** and install it |
| A build stops at "Check the Supabase settings" | A GitHub secret is missing or holds the wrong key | See **Settings on GitHub** |
