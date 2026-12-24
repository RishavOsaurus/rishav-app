# Plan: the finished app

Spec: `specs/finish-app/spec.md` · 2026-12-24

## Database

Local migrations 0008 (documents), 0009 (money planning), 0010 (vault), and three Supabase migrations with the same columns, owner-only access and same-owner links. The third also creates the private `documents` bucket. All are new tables, plus three optional columns on `transactions`. **The owner copies them in once and runs the SQL once.**

## Order of work (a commit per piece)

1. Migrations, `SYNCED_TABLES`, checks 41 onwards in `rls-check.sql`.
2. Money: bills → debts → savings goals → budgets → splits and tags → reports.
3. Documents: storage layer and upload → list and folders → viewing and versions → trash and clean-up → academic details and expiry reminders.
4. Vault: notes → journal → memories → bookmarks.
5. Search → Home blocks → Sync now → export.
6. README, RUNBOOK, CLAUDE.md draft, `/review`, all checks.
7. **Ask the owner**, then upload, build the `.ipa`, and check what's inside it.

## Execution mode

**batch**: the owner asked for the whole app before publishing.

## New packages (all from Expo, MIT, for SDK 58)

- `expo-document-picker` and `expo-image-picker`: choose a file, choose or take a photo.
- `expo-file-system`: read the chosen file for upload, write the export. Already present inside `expo`.
- `expo-sharing`: hand an export or a downloaded document to another app.

These change the iPhone side, so this round needs a new `.ipa`.

## Risks

- **Money counted twice** (a debt and its interest, a split and its whole). All sums stay in pure functions, tested against hand-worked months and random data.
- **Lost or orphaned files.** The file goes up first, then its record. If the record fails, the file is removed. A clean-up removes only files over a day old that neither the phone nor the cloud knows.
- **Too many reminders.** The iPhone holds 64; the shared list already keeps the nearest 60.
- **The size of this round.** One commit per piece, all checks after each area.

## Changes during build

- **Unfinished uploads:** the phone keeps a short list of files that may have no record, instead of listing the bucket. Simpler, and it can't mistake another phone's upload for a stray. If the app is deleted in the middle of an upload, one file can stay behind (see RUNBOOK).
- **Sync now replaces "Restore from backup".** It fetches first, then sends, so the newest change wins whichever phone syncs last. A habit counted, or a birthday added, on two phones keeps the newest; before, such a pair would have made a restore fail.
- **Home** hides new blocks until they have something in them, doesn't repeat today's tasks under reminders, and shows no journal text.
- **Writing is guarded:** leaving an unsaved note, journal entry or memory asks first.
- Two money screens are a little over the 300-line guide (`debt-screens.tsx`, `saving-screens.tsx`).

## Constitution check

Rule 5: protected files are copied by the owner. Rule 8: four packages, reasons above. Rule 10: additive only. Project rules 1–4 shape the design. Rule 6: the owner asked for the full PRD scope.
