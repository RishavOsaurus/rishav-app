# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

The Rishav App: a private, single-owner personal life-management app (tasks, goals, habits, money, documents, notes/journal) for Android and iOS. The full product spec is `docs/initial_docs.md` (PRD v1.0); it is the source of truth for scope, stack and deferred features.

Status: the whole PRD is built except its deferred list (§16) and an Android build. Specs, newest first: `specs/finish-app/` (money planning, documents, vault, search, export), `phase-3a-money`, `alarm-reminders`, `installed-app`, `nepali-calendar`, `phase-2c…`, `2b…`, `2a…`, `phase-1-foundation`. The app is installed on the owner's iPhone with SideStore.

## Stack

From the PRD (§3). Check live registry versions before pinning; as of 2026-12-15 the stable Expo SDK is **58**.

- Expo (SDK 58) + React Native + TypeScript (strict), Expo Router
- NativeWind, React Native Reanimated
- Expo SQLite (local, offline-first), Supabase (Auth, PostgreSQL, Storage)
- Zustand, TanStack Query, Zod, React Hook Form
- Expo SecureStore, Expo Notifications
- Use `npx expo install <pkg>` for Expo/RN packages so versions match the SDK.

The owner is not an app developer. Explain choices in plain language and make the technical decisions.

## Commands

Package manager: **npm**.

- Dev server: `npx expo start` (open on a phone with Expo Go)
- Typecheck: `npx tsc --noEmit`
- Lint: `npx expo lint` (ESLint, `eslint-config-expo`)
- Format: `npx prettier --write .`
- Test (all): `npx jest` (jest-expo preset + React Native Testing Library)
- Test (single file): `npx jest path/to/file.test.ts`
- Test (single test by name): `npx jest -t "test name"`
- iPhone build: GitHub → Actions → **Build iPhone app** (unsigned `.ipa` on the Releases page, installed with SideStore). Small changes: **Send update**. Steps in `RUNBOOK.md`.
- The GitHub project is public and holds only the local `public` branch. Never push local `main`: its history has the owner's email.

## Conventions

From the PRD (§18) plus confirmed preferences:

- Strict TypeScript, feature-based folders, repository pattern for data access.
- Zod validation at boundaries. Reusable UI components. Accessible UI.
- Money is stored as integer minor units (paisa), never floats. Default currency NPR.
- UUID ids, UTC timestamps, every user-owned row has ownership enforced (RLS).
- Transfers, savings allocations and debt repayments are never counted as income or expense.
- No secrets in source control: env-based config, never ship a Supabase service-role key.
- No fake or stub implementations presented as done. No unnecessary dependencies.
- Respect the PRD's deferred list (§16): no AI, voice notes, OCR, bank integrations, or collaboration.
- Aim for files of at most ~300 lines (advisory; generated files, migrations and fixtures are exempt).

## Architecture

Feature-based Expo Router app in `src/` (set up in Phase 1, `specs/phase-1-foundation/plan.md`):

- `src/app/`: routes only, as thin re-exports of feature screens. The root `_layout.tsx` nests ThemeProvider → DatabaseProvider → AuthProvider → navigator. `Stack.Protected` exposes only `sign-in` when signed out and `(tabs)` + `profile` when signed in; `AppLock` wraps the stack. Tabs use a custom floating `PillTabBar`.
- `src/features/<name>/`: screens and feature logic. `auth/` (protected) holds the session store (Zustand), the sign-in form (React Hook Form + Zod) and error mapping. `app-lock/` holds `shouldLock` and the lock overlay.
- `src/components/`: shared UI (ThemedText, Button, TextField, Card, Screen, EmptyState, Icon, PillTabBar).
- `src/theme/tokens.ts`: the only place colour values live. Exposed as CSS variables through NativeWind `vars()` and to JS through `useTheme()`. The theme choice persists in `expo-sqlite/kv-store`.
- `src/lib/`: `env.ts` (Zod-validated `EXPO_PUBLIC_*`), `supabase.ts` (lazy client; session in SecureStore through the chunked `secure-storage.ts`), `db/` (SQLite with a `PRAGMA user_version` migration runner; `db/migrations/` is protected).
- `supabase/migrations/` (protected): the cloud schema with RLS. `supabase/tests/rls-check.sql` checks RLS by role impersonation.
- `src/features/plan/`: `domain/` (pure: recurrence, grouping, schemas), `data/` (repositories over the `Db` interface in `src/lib/db/database.ts`, reached through `getAppDb()`), `hooks/` (TanStack Query; all keys under `['plan']`, every write through `usePlanWrite`), `screens/`, `components/`, and `reminders-runtime.tsx`.
- `src/features/growth/`: goals, milestones, habits, habit logs and resolutions (2b), the same shape as `plan/`. `domain/` is pure (schedule, streaks, stats and heatmap, progress; days are local `YYYY-MM-DD` strings). Query keys sit under `['plan', 'growth', …]`, so `usePlanWrite` refreshes them. Habit reminders come from `data/habit-reminders.ts` and share `reconcile` with task reminders. Links to habit, goal and resolution pages go through `routes.ts`.
- `src/features/people/`: people and their important dates (2c). A birthday is the `important_dates` row with kind `birthday` (one per person, saved with the person form). Yearly dates are month/day/optional year numbers in their own `calendar` ('ad' or 'bs'), never instants; `domain/annual.ts` holds next-occurrence, age, 29 Feb and BS day-32 rules. `data/person-reminders.ts` is the third reminder source (the day before and on the day, at the date's `remind_time`). `contacts.ts` wraps `expo-contacts` (picker only; tests use `jest/contacts-fake.js`). Query keys under `['plan', 'people', …]`; page links through `routes.ts`.
- `src/features/money/`: accounts, own categories and transactions (3a), the same shape as `plan/`. Amounts are whole paisa; `domain/amount.ts` parses typed text digit by digit. Balances are never stored: `domain/totals.ts` works them out. Transfers and balance corrections (`adjustment`) are never income or spending; refunds lower spending. Built-in categories live in `domain/categories.ts` with keys that must never change; a credit card's debt is a negative balance. Query keys under `['plan', 'money', …]`; page links through `routes.ts`.
  Money planning (`bills-repo`, `debts-repo`, `savings-repo`, `budgets-repo`): a bill never records itself, a savings goal moves no money, and only a repayment's interest is spending.
- `src/features/documents/`: files live only in the private `documents` bucket (`data/bucket.ts`, 60-second links). `data/upload.ts` sends the file first, then saves its record; `data/strays.ts` remembers files that may have no record and removes them later. Tests: `jest/files-fake.js`.
- `src/features/vault/`: notes, journal, memories, bookmarks, collections. `domain/markdown.ts` is our own small parser; links open only through `isSafeLink`.
- `src/features/home/blocks.ts`: which blocks Home shows and their order (kv-store). `src/features/search/data/search-index.ts`: every searchable kind; add new kinds there. `src/features/export/`: JSON of all tables and a CSV of transactions. `src/features/links/`: every reminder in one list, and which page each opens.
- `src/components/form/`: shared form fields and `useAppForm` (saving, errors, `guard: true` asks before losing unsaved writing). `src/lib/db/rows.ts`: `insertRow`, `changeRow`, `deleteRow` save and queue in one go; use them in new repositories. `src/lib/confirm.ts`: `OwnerError` for messages the owner should read.
- `src/lib/sync/`: the reusable backup pattern. A repository write calls `saveAndQueue(tx, table, row, op)`, which saves the whole row and appends a `sync_outbox` entry in the same transaction. `uploader.ts` uploads (newest per row, parents first by `SYNCED_TABLES` order, upsert by id); `backup-engine.ts`/`backup-runtime.tsx` decide when; `restore.ts` brings rows back (newer wins, not re-queued; also drops older waiting changes). `features/profile/sync-now.ts` runs restore, then upload. Deletes are soft (`deleted_at`). A new synced table needs: a local migration, a Supabase migration with RLS, an entry in `SYNCED_TABLES`, and `rls-check.sql` checks.
- `src/lib/calendar/`: the Nepali calendar (Bikram Sambat). `bs.ts` converts BS ↔ AD on local days using only `nepali-date-converter`'s month-length table (2000–2090 BS; null outside it). `format.ts` writes a day in either calendar. `month.ts` holds months and grids for `CalendarGrid`/`DateField` in `src/components/`. `holidays.ts` lists public holidays by BS year from the government's notice; add each new year by hand (Falgun). `preference.ts` stores the owner's calendar (kv-store and Zustand, default AD). Stored dates stay AD local days; only yearly dates, goals, resolutions and monthly/yearly repeats remember a calendar. Label helpers take `cal` as their last argument, defaulting to AD.
- `src/lib/notifications/`: `reconcile.ts` (pure; one list from tasks, habits and people, by `kind`) and `scheduler.ts` keep the phone's notifications equal to the database; identifier = reminder id.
- `src/lib/alarms/`: reminders with `alert_style` 'alarm' ring through AlarmKit (`react-native-alarm-scheduler`, only via `native.ts`, null in Expo Go). `plan.ts` is pure; `sync.ts` sets the 20 soonest and the rest go out as notifications, never both. `answers.ts` handles Done and Snooze once each and must run before `sync.ts`, because cancelling an alarm forgets its button presses. Snooze is native, in `patches/`. Tests: `jest/alarms-fake.js`.
- `.github/workflows/`: `checks.yml` runs first in both `ios-build.yml` and `update.yml`. Updates use `expo-updates` with the `fingerprint` runtime version, compared with the newest release's `fingerprint.txt`, so a native change needs a new build. `scripts/check-*.mjs` keep secret keys out of builds.
- `src/lib/local-changes.ts`: `notifyLocalChange()` after writes wakes backup and reminders.
- Tests: `jest/setup.js` fakes Reanimated, Supabase (`jest/supabase-fake.ts`, signed in by default, with an in-memory table store), local authentication (unlock succeeds), notifications (`jest/notifications-fake.js`) and expo-network. SQLite is real: `SQLiteProvider` runs on Node's built-in `node:sqlite` (`jest/expo-sqlite-fake.js`), and repository tests use `createTestDb` (`jest/sqlite-node.ts`). Screen tests render the whole app with `renderRouter`.

Data flow (PRD §13): local-first SQLite writes plus an outbox (`sync_outbox`) uploaded to Supabase (one-way backup, last write wins; multi-device sync is Phase 6). Document binaries will live only in Supabase Storage.

## Things Claude gets wrong

- NativeWind resolves conflicting classes by CSS order, not by the order they're written. Use component props (`padded`, `tone`, `weight`) instead of override classes. Weight utilities are disabled: use `font-sans-regular|medium|semibold|bold`.
- React Native Testing Library 14: `render` and `fireEvent` are async; always `await` them. `UNSAFE_*` queries are gone, and spying on `react-native` exports doesn't reach components: test pure helpers instead.
- Expo rewrites `tsconfig.json` formatting, so it is in `.prettierignore`. TypeScript 6 needs `types: ["jest", "expo/types"]` listed explicitly.
- The test-protect hook blocks edits to every existing test file, including ones written minutes ago. Get new tests right before writing them; `toHavePathname` takes a string only.
- Typed routes don't list `x/[id]` for a folder route `x/[id]/index.tsx`. Use the cast helpers in `src/features/growth/routes.ts` and prove the link works in a screen test.
- Prettier run on a scratchpad draft outside the repo ignores `.prettierrc` (double quotes). Use `npx prettier --config .prettierrc` on drafts of protected files.
- `react-hooks` lint rejects reading the clock (`Date.now()`) during render and hook calls inside helpers not named `use…`.
