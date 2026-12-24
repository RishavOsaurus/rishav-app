# Plan: everyday money (Phase 3a)

Spec: `specs/phase-3a-money/spec.md` · 2026-12-24

## Database (three new tables)

- `accounts`: name, type, institution, currency, `opening_balance` in paisa, notes, `archived_at`.
- `categories`: only the owner's own ones. The built-in list lives in code with fixed keys, so a new phone never gets duplicates.
- `transactions`: type (income, expense, transfer, refund, adjustment), `amount` in paisa, account, `to_account_id` for transfers, day, optional time, category (a built-in key or one of the owner's), party, notes. The database itself refuses a wrong shape: a transfer without a second account, an expense without a category, a zero amount.

Balances are always calculated from the opening balance and the transactions, never stored, so they can't drift.

## Order of work

1. Local migration 0007, Supabase migration, `SYNCED_TABLES`, checks 36–40 in `rls-check.sql`. **The owner copies the protected files and runs the SQL.**
2. `src/features/money/domain/` (pure): `amount.ts` (typed text ↔ paisa, Nepali grouping), `categories.ts`, `totals.ts` (balances, month summary), `schema.ts`. Tests first.
3. `data/`: accounts, categories and transactions repositories; hooks through `usePlanWrite`, so backup wakes up.
4. Screens: Money tab, account (add, edit, view), transaction (add, edit), all transactions, own categories.
5. Home: this month's money and the two quick buttons.
6. Restore offer mentions accounts. README, RUNBOOK, CLAUDE.md draft.
7. `/review`, all checks, then ask before uploading. No iPhone-side change is expected, so it can go out as an update.

## Execution mode

**batch**, one commit per step.

## Risks

- **Wrong sums** are the worst failure. Totals are pure functions over whole paisa, tested against hand-worked months and against random data: the accounts must always add up to opening + income + refunds − expenses ± corrections.
- **Restore order**: a transfer needs both accounts first. `SYNCED_TABLES` lists accounts, categories, then transactions.
- **The app arriving before the Supabase step**: changes wait on the phone and upload once the tables exist.

## Constitution check

No conflicts. "Debt payments" from the PRD's category list waits for 3b (project rule 1).

## Changes during build

- The time of a transaction is in the database but not in the form yet: the day is enough for everyday use.
- Added a "Used lately" group to the category choice, so repeat spending takes fewer taps.
