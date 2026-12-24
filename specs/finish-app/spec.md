# Spec: the finished app

2026-12-24. The owner asked for everything that's left to be built first, then one upload and one new `.ipa`. Source: PRD §5, §7–§11, §13, §14. Everyday money (3a) is already built.

## Goals

1. **Money planning (3b)**: budgets (monthly or custom period, overall or per category, optional carry-over, a warning level), savings goals with contributions, bills and other repeating money, debts both ways with repayments (principal and interest kept apart), splitting one purchase over categories, tags, and reports (income against spending, trends, savings rate, net worth, yearly).
2. **Documents (4)**: upload files and photos to a private Supabase bucket; view, download, search, favourite, archive, folders, tags, versions, expiry reminders, a trash that can be undone, and academic details.
3. **Vault (5)**: notes (Markdown) with collections, pins and links; a journal with moods and templates; memories on a timeline; bookmarks.
4. **Bringing it together (6)**: search across everything, a Home whose blocks can be hidden and reordered, "Sync now", and export of all data.
5. **One new iPhone build** with all of it.

## Decisions (the owner can change them)

- NPR only. The currency is stored, so others can follow.
- A personal reminder is a task with a reminder, which already exists. There is no second kind.
- Money set aside for a savings goal is a note of intent: it moves no balance and is never spending.
- Borrowing, lending and repaying change an account's balance but are never income or spending. Only the interest part is.
- A bill never adds itself. It reminds, and one tap on "Paid" records it. The app can't know whether it was really paid.
- PDFs open through a link that expires after a minute, in the phone's own viewer.
- The trash is emptied by the owner, never automatically.
- "Sync now" sends what's waiting and fetches anything newer. The newest change wins.

## Non-goals

PRD §16's deferred list, other currencies, photos of people, an Android build (can follow; nothing prevents it).

## Acceptance criteria

- [ ] PRD §19's 17 points hold, except that several devices sync when asked, not live.
- [ ] Balances always equal opening + transactions + debt movements, to the paisa.
- [ ] A document's file is only ever in the private bucket. Nobody else can list, read, add or remove it.
- [ ] A failed upload leaves neither a document without a file nor a file nobody can find.
- [ ] Everything except document files works offline.
- [ ] Reminders for bills, debts and documents arrive as a notification or an alarm, and never show an amount.
- [ ] An export holds every table and can be read without this app.
- [ ] VoiceOver, large text, light and dark, both calendars.
