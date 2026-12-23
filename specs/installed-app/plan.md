# Plan: the installed app on your iPhone

Spec: `specs/installed-app/spec.md`. iPhone only, free Apple ID, free Expo account.

## Order of work

1. **App identity** (`app.json`): permanent ID `com.rishavosaurus.rishavapp`, build number, and server push switched off, because our reminders are scheduled on the phone.
2. **Updates without reinstalling**: add `expo-updates` (Expo's own, MIT), channel `live`. Expo's "fingerprint" check stops an update reaching an app build it doesn't fit.
3. **Version line in Profile**: shows the app version and which update is running, so you can see a change arrive. Tested with a fake `expo-updates`.
4. **Test alarm**: add `react-native-alarm-scheduler` 1.1.1, pinned (MIT, supports our Expo version, updated Nov 2026). A temporary Profile button, installed app only, sets one alarm 2 minutes ahead. It never touches real reminders.
5. **iPhone build** (`.github/workflows/ios-build.yml`): started by hand only. Runs tests, types and lint, then builds on GitHub's Mac with Xcode 27.1, without signing (SideStore signs it). It checks that no secret key is inside, then puts the `.ipa` on the project's Releases page.
6. **Update sender** (`.github/workflows/update.yml`): started by hand, same checks first. It stops if no installed build matches.
7. **Guides**: RUNBOOK and README get the install, nightly refresh, missed refresh and re-linking steps. I draft the CLAUDE.md change and you copy it in.
8. **Upload and build**: scan for private data, upload the clean public version, then run the build and fix what fails.
9. **On your iPhone**: SideStore, install, sign in, restore, then the checklist from the spec.
10. **Nightly Shortcut, first update, test alarm**: write down whether the alarm rang, then remove the button and package.
11. **Close**: `/review`, then a final report.

## What I need from you

- Before step 5: a free account at expo.dev, plus one access token from it.
- You paste three values into GitHub's secret settings yourself: the Expo token, Supabase address and Supabase public key. I never see them.
- Steps 9 and 10: your iPhone, a cable and this PC, with iTunes and iloader installed.

## Execution mode

**Batch for steps 1 to 7, chunked from step 8.**

I do steps 1 to 7 in one go, then stop. From step 8 we go one step at a time, because it involves your accounts and phone. I ask before every upload and every update sent to your phone.

## Risks

- **Riskiest: the first Mac build.** This app has never been built outside Expo Go, so expect a few failed tries. They're free.
- **The alarm may stay silent** on a free Apple ID. The rest still works, and we then choose another approach.
- **Losing data in the switch.** Expo Go stays installed, and we check the backup is complete before moving.
- **Download is public.** The app file includes your Supabase address and public key. Sign-ups are off, and the database rules guard your data.

## Files that change

`app.json`, `package.json`, `jest/setup.js`, `src/features/profile/` (version line, temporary alarm test), `.github/workflows/`, `scripts/`, `README.md`, `RUNBOOK.md`, `CLAUDE.md` (owner copies it in), `intent/alarm-reminders.md` (the test result).

## Rejected

- Expo's own build service: iPhone builds there need a paid Apple account.
- Reinstalling for every change: too much hassle.

## Constitution check

No conflicts. No secrets in code or logs, checks run before every build, both new packages are MIT, and there are no database changes.

## Changes during build

- The checks are their own workflow (`checks.yml`), so the build and the update sender share them.
- The update is bundled and checked for secret keys first, then sent, so nothing unchecked leaves GitHub.
- `updates.url` and the Expo project ID are added in step 8, once the owner's Expo account exists.
- **AltStore Classic instead of SideStore** (2026-12-22). LocalDevVPN, which SideStore needs, was removed from the App Store, and iloader failed with Apple error -29004. AltStore signs in through the PC's own iTunes. The cost: the weekly refresh needs the PC on, so the spec's "without help" now means "whenever the PC is on".
- The first Mac build worked on the first run (`ios-1.0.0-1`). The app installed, opened and restored the owner's data.
- The first update (the alarm id fix) reached the phone without a reinstall, and the test alarm went off.
- **The alarm package stays; only the test button goes.** Removing the package would need a new build now and another one when alarms are built.
