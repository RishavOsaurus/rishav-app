# Spec: everyday money (Phase 3a)

2026-12-24. Source: PRD §7. Money is built in two rounds: this one (accounts, income, expenses, transfers, a monthly overview), then 3b (budgets, savings goals, bills and subscriptions, debts, charts and yearly reports).

## Problem

The Money tab is empty. The owner can't see what they have, or where the money goes.

## Goals

1. **Accounts**: cash, bank, savings, digital wallet, investment, credit card or other, each with a name, an optional institution and notes, and an opening balance. The current balance is calculated. An account can be archived.
2. **Income and expenses**: amount, day, account, category, who from or to, notes. Adding one takes a few taps.
3. **Transfers** between the owner's accounts, **refunds**, and **balance corrections** ("it's really NPR 4,250 now").
4. **Categories**: the PRD's list is built in. The owner can add their own, also as a subcategory of a built-in one.
5. **Money tab**: total balance, this month's income, spending and what's left, spending by category, accounts, latest transactions.
6. **All transactions**: by month, with search and filters by account, category and type.
7. Home shows this month's income and spending, with quick buttons to add either.

## Decisions (proposed, the owner can change them)

- **NPR only** for now. The currency is stored with each account, so others can be added without redoing data.
- **A month follows the calendar setting**: with BS chosen, "Poush 2083" is 1–30 Poush.
- Amounts show Nepali digit grouping: NPR 1,25,000.50.
- "Debt payments" is left out of the expense categories until 3b. Project rule 1 says a debt repayment is never an expense, so debts need their own place.

## Non-goals (3b or later)

Budgets, savings goals, recurring transactions, debts, charts over time, net worth history, splitting one purchase over categories, tags, receipt photos (needs Documents), other currencies, export. Never: bank connections, card numbers, PINs or passwords.

## Acceptance criteria

- [ ] Balances are exact to the paisa. Amounts are whole paisa everywhere, never decimals.
- [ ] A transfer changes two balances and is never income or spending. A correction changes one balance and is neither.
- [ ] A refund lowers spending in its category and raises the balance.
- [ ] An account with transactions can be archived but not deleted. Archived accounts keep their history; their balance leaves the total only when it's zero.
- [ ] Editing or deleting a transaction updates every balance and total at once.
- [ ] An amount of zero, letters, or more than two decimals is refused in plain words.
- [ ] Month totals are right in both calendars, including a 32-day Asar.
- [ ] Everything works offline, is backed up, and is restored on a new phone.
- [ ] Money amounts never appear in notifications or logs.
- [ ] Works with VoiceOver, large text, light and dark.

## Constitution check

Project rule 1 (money integrity) and 2 (owner-only rows) shape the design. New tables only (rule 10), copied in by the owner (rule 5). No new package.
