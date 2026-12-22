# Review instructions

Used by `/review`. Every finding cites a file and line and explains the input or path that triggers it.

## Passes

### Bugs
- Boundary conditions: empty input, zero, max value, first/last item in a list
- Null/undefined: is every value from outside this change's control (storage, network, device APIs, route params) checked before use?
- Error handling: are errors shown to the owner in plain words, or silently swallowed?
- Off-by-one / inverted logic: comparisons, loop bounds, boolean conditions, time windows
- Resources: subscriptions, listeners, timers and database statements released on every path, including errors and unmount
- Concurrency and async: can two taps, a late network reply or an app-state change interleave badly? Is state set after unmount?
- Offline-first: does the change still work with no connection, and does a local write survive a restart?
- Money (project rule 1): amounts are integer paisa, never floats; transfers, savings allocations and debt repayments never count as income or expense
- Does the diff satisfy spec.md's acceptance criteria, including its edge cases?

### Security
(From the OWASP Top 10, trimmed to this app.)
- Injection: SQL (expo-sqlite, Supabase) uses bound parameters, never string-built queries
- Authentication/authorization: access is enforced by Supabase Row Level Security on the server, never only by the app hiding a screen; every new table has RLS with owner-only policies
- Sensitive data: no secrets, tokens, passwords or personal data in logs, error messages, comments, tests or fixtures; the service-role/secret key never appears anywhere
- Input validation: untrusted input (forms, stored values, network replies, deep links) is validated (Zod) before use
- Access control: nothing lets anyone other than the owner reach data or actions; no sign-up or sharing path appears
- Local storage: sessions and secrets only in SecureStore; documents never kept permanently on the device (project rule 3)
- Dependencies: a new or bumped dependency is maintained, permissively licensed, latest stable for the SDK (constitution 8/8a), with a stated reason

### Accessibility and design
- Interactive elements have a role and a label; touch targets are at least 44pt
- Text respects Dynamic Type (no fixed heights that clip text; caps only on constrained chrome)
- Both light and dark themes work; colours come from `src/theme/tokens.ts`, never hard-coded
- Motion respects Reduce Motion; tab switches don't animate

### Compliance
- The diff matches spec.md, plan.md and constitution.md (scope, protected paths, deferred list)

### Documentation
- If the diff changes user-facing behaviour or a setup/run step, README.md and RUNBOOK.md are updated in the same diff

## What Important means here
Important: breaks behaviour, loses or leaks data, weakens security or privacy, breaks a core flow for VoiceOver or large text, or breaches a constitution principle. Everything else (style, naming, wording, small visual polish) is a Nit.

## Cap the nits
Report at most 5 nits per review; summarize the rest as a count.

## Do not report
- `package-lock.json` contents (review the `package.json` change instead)
- Formatting, type errors and lint findings: Prettier, `tsc` and ESLint already enforce these and must pass before review
- `.expo/` and other generated build output (not committed)

Patch files in `patches/` are reviewed: check the stated reason and that the patch is as small as possible.
