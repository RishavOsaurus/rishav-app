# Plan: Phase 1 — App Foundation (The Rishav App)

## Context

There's no code yet. `specs/phase-1-foundation/spec.md` defines Phase 1: a runnable Expo app on the owner's iPhone (Android also works) with email/password sign-in to the owner's existing Supabase project, a Face ID app lock, section navigation, the "Quiet Personalism" design system with light and dark themes, and data foundations (local SQLite with migrations, Supabase tables with RLS, an outbox table). The owner is not a developer, works on Windows, and tests through Expo Go.

Decisions made during planning (2026-12-15):
- **5 tabs + Profile:** tabs are Home, Plan, Money, Documents, Vault. Profile opens from an avatar button in the Home header, because Android allows at most 5 tabs and iOS hides a 6th behind "More". This departs from spec AC "tab bar shows six", so the spec gets updated in step 1.
- **Font:** ~~the system font~~ → changed 2026-12-15 (owner): **Plus Jakarta Sans**, bundled per weight, to match `docs/design inspo.png`. Dynamic Type still applies.
- **Visual direction (2026-12-15, owner):** follow `docs/design inspo.png` (sage mist, deep teal accent, frosted cards, pills). The first cream palette read as "Claude-like" and was replaced.
- **Tab bar (2026-12-15, owner):** a custom **floating pill tab bar** (from the reference) instead of `NativeTabs`. Built on Expo Router's JS `Tabs` with a custom `tabBar`; accessibility and safe-area handled in our component.
- **Execution mode:** chunked.
- **Location:** the project moves out of OneDrive to `C:\dev\The_Rishav_App` before any install (step 0).

## Verified versions (npm registry, 2026-12-15)

Expo SDK 58 (`expo` 58.1.3) bundles react-native 0.88.2, React 19.3, Reanimated 4.7.1, worklets 0.13, expo-router 58.1, expo-sqlite 58.0, expo-secure-store 58.0, expo-local-authentication 58.0, jest-expo 58.0. NativeWind latest stable is 4.2.7 (needs tailwindcss 3.x); v5 is RC only, so it's not used (constitution rule 8a: stable). Install every Expo/RN package with `npx expo install` (or the agent CLI's `install`) so versions match the SDK.

## Architecture

PRD §18 asks for a feature-based architecture, so the expo-project-structure layout gets feature folders:

```
src/
  app/                     # Expo Router routes ONLY
    _layout.tsx            # providers: theme, query client, auth gate, app lock
    sign-in.tsx
    (tabs)/_layout.tsx     # Tabs + floating pill tabBar: home, plan, money, documents, vault
    (tabs)/index.tsx | plan.tsx | money.tsx | documents.tsx | vault.tsx
    profile.tsx            # pushed from Home header avatar
  features/
    auth/                  # PROTECTED (needs owner OK): supabase session, sign-in form (RHF + Zod), auth store (Zustand)
    app-lock/              # expo-local-authentication, AppState timing (pure fn: shouldLock)
    home/ plan/ money/ documents/ vault/ profile/   # screen bodies; Phase 1 = empty states
  components/              # ThemedText, Button, TextField, EmptyState, Screen, Icon, AvatarButton
  theme/                   # tokens.ts (single source: light/dark palettes, spacing, type, radius, motion), use-theme.ts, index.ts
  lib/
    supabase.ts            # client; storage = chunked SecureStore adapter
    secure-storage.ts      # splits values > ~2KB across SecureStore keys
    env.ts                 # Zod-validated EXPO_PUBLIC_* vars; clear error if missing
    db/                    # expo-sqlite open, migration runner (PRAGMA user_version), migrations/ (PROTECTED)
    query-client.ts
supabase/migrations/       # PROTECTED: profiles, user_preferences, RLS, auto-create profile trigger
supabase/tests/rls-check.sql
global.css, tailwind.config.js, babel/metro config for NativeWind
.env.example (EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY), .gitignore (.env*, node_modules, logs/)
```

Key design choices:
- **Theme:** `theme/tokens.ts` is the only place that holds color values. The root view applies them as CSS variables through NativeWind's `vars()`, so `className="bg-surface text-ink"` works and switches with the scheme. `useTheme()` gives the same values to JS-only consumers (tab tint, icons, status bar). The theme choice (light/dark/system) persists through `expo-sqlite/kv-store`, which is built in and adds no dependency. The palette is derived with the ui-ux-pro-max + frontend-design skills and checked for WCAG AA.
- **Tabs:** Expo Router `Tabs` with a custom floating pill `tabBar` (owner decision, see above). Icons are outline SF Symbols on iOS and Material Symbols on Android via `expo-symbols`.
- **Auth gate:** no session → only `sign-in` is reachable. Errors are mapped to plain messages (wrong credentials / offline / unknown). No sign-up anywhere; the owner also turns off sign-ups in the Supabase dashboard.
- **App lock:** an overlay covers all content until `authenticateAsync` succeeds. It re-locks on cold start and after more than 60s in the background. If no biometrics or passcode is enrolled, it shows an explanation and lets the owner continue.
- **SQLite:** the migration runner applies numbered SQL steps in a transaction and bumps `user_version`, so a re-run is a no-op. Migration 1 creates `sync_outbox` (id, entity, entity_id, op, payload, created_at, attempts, last_error), which stays unused for now.
- **Supabase:** `profiles` (id = auth.users.id) and `user_preferences` (user_id, theme, currency default 'NPR', timestamps UTC). Both have RLS with `auth.uid()` policies for select/insert/update and no delete policy. A trigger creates a profile on sign-up. RLS is verified with SQL role impersonation (`supabase/tests/rls-check.sql`), with no second real account needed.

## Files that change

New: everything above, plus `package.json`, `app.json` (name "The Rishav App", scheme, `NSFaceIDUsageDescription` via the expo-local-authentication plugin), `tsconfig.json` (strict, `@/*` alias), `eslint.config.js`, `.prettierrc`, `jest.config.js`. Edited: `specs/phase-1-foundation/spec.md` (5 tabs + Profile), `README.md` (status, setup steps), and `CLAUDE.md` Architecture section at the end (protected → owner OK). Representative paths: `src/app/(tabs)/_layout.tsx`, `src/theme/tokens.ts`, `src/lib/db/migrate.ts`, `src/features/auth/use-session.ts`, `supabase/migrations/0001_profiles.sql`.

## Execution mode

**chunked**: stop after each step in "Order of work" so the owner can check the app on their iPhone before continuing. (Owner's choice. Phase 1 has ~40 files, several protected-path edits and owner-run setup steps.)

## Order of work (chunked: stop for the owner after each step)

0. **Move project:** move the folder to `C:\dev\The_Rishav_App` and copy the Claude memory folder to the new project key. The owner reopens Claude Code there, then runs `/implement`.
1. **Scaffold:** `git init`. Create the Expo SDK 58 app with the default TS template, move it to the `src/` layout, enable strict TS, set up ESLint + Prettier + Jest (jest-expo, RNTL) and `.gitignore`, and write `.env.example`. Update spec.md for the 5 tabs + Profile decision. *Check:* tsc/lint/jest pass; the owner sees the starter app in Expo Go.
2. **Design system:** install NativeWind 4.2.7 + tailwind 3. Write tokens (palette via skills, AA-checked), `useTheme`, ThemedText, Button, TextField, Screen and EmptyState, and the theme persistence with tests. *Check:* a temporary token preview screen in light and dark on the phone, removed afterwards.
3. **Navigation:** floating pill tab bar (custom `tabBar`) with 5 tabs and honest empty states, a Home greeting and date (pure, tested `greetingFor(date)`), an avatar button opening Profile, and the theme switch in Profile. *Check:* all tabs and both themes on the phone.
4. **Local database:** expo-sqlite open, the migration runner with tests (a fake executor for ordering/idempotency logic), migration 1 (`sync_outbox`), run on startup. *Check:* a cold start twice shows no errors and `user_version` = 1.
5. **Supabase schema (protected `migrations/`):** SQL migrations for profiles, user_preferences, RLS and the trigger, plus `rls-check.sql`. The owner applies them via the Supabase SQL editor (or `npx supabase db push` after `! npx supabase login`), turns off sign-ups, creates their one user and runs the RLS check.
6. **Auth (protected `auth/`):** env validation, the chunked SecureStore adapter (tested), the Supabase client, the session store, the sign-in screen (RHF + Zod), the auth gate and sign out. The owner fills `.env` locally; I never read it. *Check:* sign in, restart and stay signed in, wrong password, airplane mode.
7. **App lock:** the expo-local-authentication plugin config, `shouldLock(now, backgroundedAt)` with tests, the lock overlay and the no-enrollment message. *Check:* lock on launch and after 60s in background; passcode fallback in Expo Go.
8. **Polish and close:** an accessibility pass (labels, 44pt targets, reduce-motion on Reanimated entrances), the impeccable / emil-design-eng review of the screens, README setup steps, and the CLAUDE.md Architecture section (owner OK). Then run `/review`.

## Risks

- **NativeWind 4.2.7 on RN 0.88 / Reanimated 4.7:** not yet confirmed for this SDK. *Mitigation:* verify in step 2 before building on it. If it's broken, fall back to StyleSheet + `useTheme` tokens (same tokens file) and record the change in this plan.
- **Supabase session > 2KB in SecureStore:** the chunked adapter, with tests.
- **Face ID in Expo Go:** may fall back to the passcode, which is accepted in the intent. Real Face ID gets tested in the later sideload build.
- **Owner-run steps (Supabase SQL, `.env`):** each is written step by step in plain language. I don't read `.env` (deny rule).
- **Custom tab bar:** we own its accessibility (tab roles, selected state, labels) and bottom safe-area spacing; screens must pad their content so the floating bar never hides the last item.
- **Folder move:** do it before anything is installed. OneDrive placeholder files get copied in full first.

## Constitution check

- Rule 1 / project rule 2: keys only in a gitignored `.env`, the publishable key only, no service-role key; `.env.example` holds names only.
- Rule 5: `auth/` and `migrations/` edits (steps 4–6) ask the owner first (`ALLOW_PROTECTED_EDIT=1` per confirmed edit). CLAUDE.md is edited in step 8 with OK.
- Rule 6: the 5-tab change is recorded in spec.md (owner-approved), not slipped in.
- Rule 8 / 8a: every dependency is from PRD §3 or a test/lint tool the owner chose. NativeWind is pinned to 4.x stable with the reason above; everything else uses SDK-matched latest.
- Rule 10: migrations are additive; down notes are included.
- Project rule 2: RLS on every table, no sign-up path. Rule 4: nothing from the deferred list.
- No conflicts otherwise.

## Verification

- Every step: `npx tsc --noEmit`, `npx expo lint`, `npx jest` all pass before stopping for the owner.
- On device (owner, iPhone with Expo Go): go through each step's *Check*, then the full spec acceptance list at the end of step 8.
- RLS: `supabase/tests/rls-check.sql` shows another uid sees 0 rows and the owner sees their own.
- I can't see the phone screen. Visual checks rely on the owner's screenshots, and I won't claim visual verification I didn't do.
