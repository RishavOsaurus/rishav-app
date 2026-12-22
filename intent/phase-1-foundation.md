# Intent: Phase 1 — App Foundation

Source: owner (Rishav), 2026-12-15. Based on PRD §17 Phase 1 (`docs/initial_docs.md`) plus answers given in conversation.

## Problem

There is no app yet. The owner wants a single private home for their tasks, money, documents, notes and memories, as a real native app on their own phone, installed without the App Store. Before any feature (tasks, money, documents) can be built, the app needs a solid base: something that runs on the phone, looks and feels like the intended product, keeps data private, and stores data locally and in the owner's own cloud.

## Proposed outcome

When Phase 1 is done, the owner can:

1. Open the app on their iPhone (and it also runs on Android).
2. Unlock it with Face ID (or the phone's passcode as a fallback) every time it opens.
3. Sign in once with email and password to their own Supabase project. There is no sign-up screen; the single account is created directly in Supabase.
4. Move between the six main sections (Home, Plan, Money, Documents, Vault, Profile). Each one is an honest empty state, not fake data.
5. See the "Quiet Personalism" design: warm ivory light theme (default), deep charcoal dark theme, muted forest green accent, clean typography, generous spacing.
6. Rely on the plumbing being in place for later phases: a local SQLite database with migrations, a connection to Supabase with Row Level Security, and the core architecture (feature folders, repository pattern, validation) that every later module builds on.
7. Sign out from Profile.

## Affected users and systems

- **User:** the owner only, mainly on iPhone. Android must work but gets less day-to-day testing.
- **Systems:**
  - The owner's existing Supabase project (Auth, PostgreSQL).
  - Expo / React Native app on the phone: Expo Go during development, later a sideloaded build.
  - Local SQLite database on the phone.

## Constraints

- Everything in `constitution.md` applies, especially privacy and single owner, no secrets in source control, and the service-role key never in the app.
- Stack is fixed by PRD §3 (Expo SDK 58, Expo Router, NativeWind, Expo SQLite, Supabase, Zustand, TanStack Query, Zod, React Hook Form, Reanimated, SecureStore).
- The owner is not an app developer. Setup steps they must do themselves (Supabase keys, phone settings) need plain step-by-step guidance.
- Developed on Windows with no Mac. iPhone testing goes through Expo Go first.
- No public registration and no social login.
- Supabase project URL and public (anon) key live in a private, gitignored settings file.

## Resolved (2026-12-15)

The owner accepted the suggested answers by proceeding to /specify:

1. A passcode fallback is fine in Expo Go during development. Real Face ID comes with the sideloaded build.
2. Phase 1 builds the sync groundwork only (tables, connection, outbox table). The real sync engine is built with Tasks in Phase 2.
3. Dark theme works in Phase 1, with a toggle in Profile. Light stays the default.
4. Home shows a greeting and date plus an honest empty state.
5. Expo Go is used for Phase 1 development. The GitHub Actions + SideStore standalone build is set up at the end of Phase 1.

## Open questions (as originally asked)

1. **Face ID in Expo Go:** Expo Go may not support Face ID on iPhone and may fall back to the passcode. Full Face ID could need a custom development build, which means getting an iOS build onto the phone earlier than planned. Is a passcode fallback acceptable during development?
2. **Sync in Phase 1:** does Phase 1 include the outbox sync engine itself (local ↔ cloud), or only the database tables and connection, with the real sync engine built alongside the first feature in Phase 2?
3. **Dark theme:** fully working with a toggle in Profile in Phase 1, or designed now and switchable later? (The PRD says light is the default.)
4. **Home screen in Phase 1:** a greeting and date with empty sections, or just an empty state until features exist?
5. **iPhone install path:** is Expo Go enough for all of Phase 1, or should Phase 1 also set up the GitHub Actions + SideStore build so the app runs on its own?
