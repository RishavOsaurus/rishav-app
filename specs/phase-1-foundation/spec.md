# Spec: Phase 1 — App Foundation

Source: `intent/phase-1-foundation.md` · PRD `docs/initial_docs.md` §3, §4, §14, §15, §17 · 2026-12-15

## Problem

There is no app yet. The owner wants a private, native "digital home" on their iPhone (and Android). Every later module (tasks, money, documents, vault) needs the same base: an app that runs on the phone, is locked to the owner, follows the "Quiet Personalism" design, and has local and cloud storage ready.

## Goals

1. A runnable Expo app (SDK 58, TypeScript strict) that opens on the owner's iPhone through Expo Go and also runs on Android.
2. A private sign-in: email and password against the owner's existing Supabase project, with no sign-up path anywhere in the app.
3. An app lock: device biometrics (Face ID or fingerprint) on every launch and on return from the background, with the device passcode as fallback.
4. Six-section navigation: five tabs (Home, Plan, Money, Documents, Vault) plus Profile, opened from an avatar button in the Home header. (Changed 2026-12-15 during planning, owner-approved: Android allows at most five tabs and iOS hides a sixth behind "More".)
5. A design system implementing Quiet Personalism: color tokens for light (sage mist, default) and dark (deep green-black) themes, a deep teal accent (following `docs/design inspo.png`; the first warm-ivory palette was replaced at the owner's request on 2026-12-15), typography and spacing scales, outline icons, and core reusable components.
6. Data foundations ready for Phase 2: a local SQLite database with versioned migrations, a Supabase connection, a `profiles` table plus `user_preferences` table protected by Row Level Security, and an outbox table for future sync.
7. A Profile section with the signed-in email, a light/dark/system theme choice that persists, and sign out.

## Non-goals

- Any feature module content: tasks, goals, money, documents, notes, journal (Phases 2–5).
- The sync engine itself (push/pull, conflict handling). Phase 1 only creates its tables.
- The customizable Home dashboard and widgets (Phase 6).
- Notifications, search, data export.
- The standalone iPhone/Android install builds (GitHub Actions + SideStore, APK). These are a separate spec at the end of Phase 1.
- Sign-up, password reset UI, social login, multiple accounts.
- Anything on the PRD's deferred list (constitution, project-specific rule 4).

## User stories

1. As the owner, I open the app and it asks for Face ID before showing anything, so nobody who picks up my phone can see my life.
2. As the owner, I sign in once with my email and password and stay signed in across app restarts.
3. As the owner, I move between the five main sections from the tab bar and open Profile from the Home header, and each one tells me honestly what's coming instead of showing fake data.
4. As the owner, I see a greeting and today's date on Home.
5. As the owner, I switch between light, dark and system themes in Profile, and the app remembers my choice.
6. As the owner, I sign out from Profile and land back on the sign-in screen.

## Acceptance criteria

**App and navigation**
- [ ] `npx expo start` runs the app, and it opens on an iPhone through Expo Go without errors or red screens.
- [ ] A tab bar shows Home, Plan, Money, Documents and Vault with consistent outline icons. Each tab opens its own screen. An avatar button in the Home header opens Profile.
- [ ] Plan, Money, Documents and Vault each show a designed empty state that names the section and what it will hold. No fake or sample records appear.
- [ ] Home shows a time-appropriate greeting and today's date.

**Sign-in and privacy**
- [ ] Signed out, the only reachable screen is sign-in (email and password). There is no sign-up link or screen.
- [ ] Wrong credentials show a clear error message. Being offline on first sign-in shows a clear "no connection" message.
- [ ] The session is stored in SecureStore and survives an app restart.
- [ ] The repo holds no Supabase URL or key. The app reads them from a gitignored env file, and `.env.example` lists the variable names only. No service-role key is used anywhere in the app.
- [ ] `profiles` and `user_preferences` have RLS enabled, with policies that restrict every row to `auth.uid()`. Verified: a query from another user's session returns nothing.

**App lock**
- [ ] When biometrics or a passcode is set up on the device, the app shows a lock screen on cold start and after returning from more than 60 seconds in the background. Content stays hidden until unlocked.
- [ ] In Expo Go, where Face ID may be unavailable, unlocking falls back to the device passcode without crashing.
- [ ] If the device has no biometrics or passcode set up at all, the app explains that the lock is unavailable and still allows access after sign-in.

**Design system**
- [ ] Light theme (sage mist) is the default. Dark theme (deep green-black) is complete: no unreadable text or unthemed screens.
- [ ] Theme choice (light/dark/system) persists across restarts.
- [ ] Colors, spacing, type sizes and radii come from shared tokens. Screens contain no hard-coded hex values.
- [ ] Text and interactive elements meet WCAG AA contrast in both themes. Touch targets are at least 44pt. Screen-reader labels are set on tabs and buttons.
- [ ] Animations respect the device's reduce-motion setting.

**Data foundations**
- [ ] The local SQLite database is created on first launch through a versioned migration runner, and re-running it is a no-op.
- [ ] An outbox table exists locally, matching PRD §12 `sync_outbox`, and is unused for now.
- [ ] Cloud schema changes live as Supabase migration files in the repo.
- [ ] IDs are UUIDs and timestamps are UTC (constitution, PRD §12).

**Quality**
- [ ] `npx tsc --noEmit`, `npx expo lint` and `npx jest` all pass.
- [ ] Tests cover the migration runner, theme persistence, auth state handling and the lock timing logic.
