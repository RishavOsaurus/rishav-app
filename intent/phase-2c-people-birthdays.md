# Intent: Phase 2c — People and Birthdays

Source: owner (Rishav), 2026-12-16. Based on PRD §6.7, §5 (Home), §10 (reminders), §12 (tables) and §17 Phase 2 (`docs/initial_docs.md`), plus answers given in conversation.

## Where this sits

The last of three Phase 2 rounds: 2a tasks (done) → 2b goals, resolutions, habits (done) → **2c people and birthdays**. After that come alarm-style reminders, then the installed app.

## Problem

The owner has no private place to keep the people who matter: who they are, how to reach them, their birthday, and dates like anniversaries. Birthdays get missed because nothing warns ahead of time. The phone's own contacts app is cluttered with every number ever saved and doesn't hold notes, relationship or when the owner last spoke to someone.

## Proposed outcome

When 2c is done, the owner can:

1. **People**
   - Add a person with a name, and optionally a birthday (the year is optional), relationship (mum, best friend, colleague…), category (family, friends, work, other), phone number, email and personal notes.
   - Tap a number to call or message, or an email address to write.
   - Record the last time they were in touch ("Talked today", or pick a date), and see it on the person's page.
   - Search and browse everyone, grouped or filtered by category.
   - Optionally fill a new person in from the phone's contacts with a **Pick from contacts** button (name, number, email, birthday copied once; nothing stays linked).
2. **Birthdays and important dates**
   - Birthdays repeat every year; when the birth year is known the app shows the age they're turning.
   - Other important dates for a person: anniversaries (with how many years) and custom dates with a name ("Name day", "Moved to Kathmandu").
   - A list of what's coming up, nearest first.
3. **Reminders**
   - For each birthday and important date: a notification at 9:00 the day before and at 9:00 on the day. Can be turned off per person or per date.
   - They share the phone's notification slots with task and habit reminders.
4. **In the app**
   - Home gets an **Upcoming birthdays** section (the next few birthdays and dates) with a **See all** link to a **People** page: everyone, search, and the add button.
   - A person has a page to read, with a pen to edit (like tasks, habits and goals).
5. **Backup:** everything saves on the phone first and backs up to Supabase with the same pattern as tasks and habits, including restore on a fresh install.

## Affected users and systems

- **User:** the owner only, mainly on iPhone (Android must work).
- **Systems:**
  - Local SQLite: new tables for people and important dates (a new protected migration).
  - Supabase: matching tables with owner-only RLS and same-owner links (a new protected migration), plus `rls-check.sql` checks.
  - The sync outbox, uploader and restore (`SYNCED_TABLES`).
  - Local notifications: a third reminder source next to tasks and habits.
  - Home, a new People page and its routes.
  - A new dependency for the contacts picker (to be checked live: latest stable, maintained, permissive licence).

## Constraints

- Same as 2a/2b: local-first and offline, UUID ids, UTC timestamps, soft deletes, owner-only RLS, additive migrations.
- A birthday is a calendar date, not an instant: 14 March is 14 March wherever the phone is. A birthday without a year must work everywhere (age just isn't shown).
- 29 February birthdays need a rule for non-leap years.
- **The app never requires the phone's contacts** (PRD). The picker is optional, only runs when the owner taps it, copies the chosen person once, and never reads or uploads the whole address book. If the phone can show its own picker without a permission prompt, use that.
- Personal data (phone numbers, emails, notes) stays on the phone and in the owner's own Supabase project, protected by RLS. Nothing is logged.
- Follows the design system and sage reference; accessible (VoiceOver, large text, 44 pt targets).
- Nothing from the deferred list (§16): no AI, no voice notes, no sharing or collaboration.

## Decisions (owner, 2026-12-16)

- Placement: Home shows Upcoming birthdays; **See all** opens a People page. No new tab.
- Reminders: 9:00 the day before and 9:00 on the day, switchable off per person or date.
- Photo: **later**, with Documents (when cloud file storage exists). For now a coloured circle with initials.
- Adding people: typed in, **plus** an optional "Pick from contacts" button.

## Out of scope for 2c

- Photos (with Documents, Phase 4).
- Linking people to tasks, goals, documents or money (later, when those links are designed across modules).
- Gift ideas, notes history or a contact timeline beyond "last in touch".
- Syncing back to the phone's contacts, or keeping a person linked to a contact.
- Alarm-style reminders (the next round, for all reminder kinds).

## Open questions

1. Categories: a fixed list (Family, Friends, Work, Other) or ones the owner can add? Proposal: fixed list for now.
2. 29 February birthdays in non-leap years: remind on 28 February? (Proposal: yes, the usual convention.)
3. Should the 9:00 time be changeable in Profile? (Proposal: fixed at 9:00 in 2c; one setting can come with alarm-style reminders.)
4. "Last in touch": just a date shown on the person, or also a gentle "you haven't spoken in a while" list? (Proposal: only the date for now, no nudges.)
5. How far ahead the Home section looks: proposal, the next 30 days, at most 5 entries, and a quiet line when nothing is coming.
