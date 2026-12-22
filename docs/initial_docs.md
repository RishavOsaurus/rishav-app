# THE RISHAV APP
## Product Requirements Document (PRD)
### Version 1.0 | Private Personal Life Management System

---

## 1. PRODUCT VISION

The Rishav App is a private personal application for Android and iOS that centralizes important aspects of an individual's life.

It combines personal productivity, financial management, cloud document storage, personal knowledge management and life archiving.

The application is designed for one private owner.

It should serve as a long-term digital home for personal information, responsibilities, documents, financial records, goals, memories and important dates.

The application should be useful every day without becoming unnecessarily complicated.

## 2. PRODUCT PRINCIPLES

- Private by default.
- Cloud-backed.
- Offline-friendly for structured application data.
- Simple and intuitive.
- Premium mobile experience.
- Modular and maintainable architecture.
- No unnecessary external AI dependencies.
- No subscription or monetization requirements.
- Data portability and recovery.

## 3. PLATFORM AND TECHNOLOGY

Platforms:
- Android.
- iOS.

Technology:
- React Native.
- Expo.
- TypeScript.
- Expo Router.
- NativeWind.
- Expo SQLite.
- Supabase Auth.
- Supabase PostgreSQL.
- Supabase Storage.
- Zustand.
- TanStack Query.
- Zod.
- React Hook Form.
- React Native Reanimated.
- Expo SecureStore.
- Expo Notifications.

Use compatible stable dependencies and follow the Expo SDK compatibility requirements.

## 4. APPLICATION NAVIGATION

The application has six main sections:

1. Home
2. Plan
3. Money
4. Documents
5. Vault
6. Profile

Home acts as the central dashboard.

## 5. HOME MODULE

Provide a customizable dashboard containing:

- Greeting and date.
- Today's tasks.
- Upcoming tasks.
- Upcoming birthdays.
- Upcoming reminders.
- Monthly goal progress.
- Monthly income and expense summary.
- Budget overview.
- Recent documents.
- Recent notes.
- Recent journal entries.
- Quick actions.

Allow users to reorder or hide dashboard widgets.

Quick actions:
- Add task.
- Add expense.
- Add income.
- Add reminder.
- Upload document.
- Create note.
- Write journal entry.

## 6. PLAN MODULE

### 6.1 Tasks

Support:
- Tasks and subtasks.
- Descriptions.
- Due dates.
- Priorities.
- Categories.
- Projects.
- Statuses.
- Recurrence.
- Reminders.
- Completion history.
- List and calendar views.
- Search and filters.

### 6.2 Projects

Support:
- Project names.
- Descriptions.
- Start and target dates.
- Associated tasks.
- Status.
- Progress.
- Notes.

### 6.3 Goals

Support:
- Daily goals.
- Monthly goals.
- Yearly goals.
- Long-term goals.
- Milestones.
- Progress tracking.
- Linked tasks.
- Start and target dates.
- Completion status.
- Goal history.

### 6.4 Resolutions

Allow the user to create yearly resolutions.

Each resolution should support:
- Year.
- Title.
- Description.
- Related goal.
- Related habits.
- Progress.
- Completion status.

Provide yearly retrospective reporting.

### 6.5 Habits

Support:
- Daily, weekly and custom schedules.
- Habit logs.
- Completion history.
- Streaks.
- Calendar heatmaps.
- Progress statistics.
- Optional reminders.
- Pause and archive.

### 6.6 Reminders

Support:
- One-time reminders.
- Recurring reminders.
- Date and time.
- Snooze.
- Completion.
- Optional links to tasks, goals, people, documents and financial records.

### 6.7 People and Birthdays

Create a private personal contacts directory.

Fields:
- Name.
- Birthday.
- Relationship.
- Category.
- Phone number (optional).
- Email (optional).
- Photo (optional).
- Personal notes.
- Last interaction date.

Features:
- Upcoming birthdays.
- Annual recurrence.
- Age calculation when birth year is known.
- Birthday notifications.
- Custom important dates.
- Anniversary tracking.

Do not require access to the device's contacts.

## 7. MONEY MODULE

Build a comprehensive personal finance management system.

### 7.1 Financial Dashboard

Display:
- Total account balance.
- Net worth.
- Monthly income.
- Monthly expenses.
- Monthly savings.
- Spending breakdown.
- Budget progress.
- Recent transactions.
- Upcoming bills.
- Outstanding debts.

### 7.2 Accounts

Account types:
- Cash.
- Bank accounts.
- Savings accounts.
- Digital wallets.
- Investments.
- Credit cards.
- Custom accounts.

Fields:
- Account name.
- Account type.
- Institution.
- Currency.
- Opening balance.
- Current calculated balance.
- Notes.
- Active or archived status.

Never store banking credentials, PINs or OTPs.

### 7.3 Income

Default categories:
- Salary.
- Freelance.
- Business.
- Projects.
- Investments.
- Interest.
- Gifts.
- Refunds.
- Other.

Each income record supports:
- Amount.
- Date.
- Source.
- Destination account.
- Category.
- Description.
- Notes.
- Recurrence.

### 7.4 Expenses

Default categories:

Personal:
- Food and groceries.
- Dining.
- Transport.
- Housing.
- Utilities.
- Shopping.
- Health.
- Personal care.
- Entertainment.
- Travel.

Education and career:
- Education.
- Books.
- Software.
- Equipment.
- Certifications.
- Professional expenses.

Financial:
- Debt payments.
- Interest.
- Bank charges.
- Taxes.
- Insurance.
- Investments.

Social:
- Family.
- Gifts.
- Donations.
- Pets.
- Miscellaneous.

Allow custom categories and subcategories.

### 7.5 Transactions

Transaction types:
- Income.
- Expense.
- Transfer.
- Refund.
- Adjustment.

Support:
- Amount.
- Currency.
- Date and time.
- Account.
- Category.
- Merchant or recipient.
- Description.
- Notes.
- Tags.
- Receipt references.
- Recurrence.
- Split transactions.

Transfers between owned accounts must not be counted as income or expenses.

Support loan principal and interest separation.

Use integer minor currency units for monetary values.

### 7.6 Budgets

Support:
- Monthly budgets.
- Custom-period budgets.
- Category budgets.
- Overall budgets.
- Spending progress.
- Remaining budget.
- Threshold alerts.
- Historical comparisons.
- Optional rollover.

### 7.7 Savings Goals

Support:
- Goal name.
- Target amount.
- Current amount.
- Target date.
- Contribution history.
- Linked account.
- Progress percentage.

Savings allocations must not be counted as expenses.

### 7.8 Recurring Transactions and Subscriptions

Support:
- Daily, weekly, monthly, quarterly and yearly recurrence.
- Next due date.
- Amount.
- Category.
- Account.
- Reminder.
- Active or paused status.

### 7.9 Debt Tracking

Track money owed and money lent.

Support:
- Person or institution.
- Original amount.
- Outstanding balance.
- Interest information.
- Repayment history.
- Due date.
- Notes.

Repayments must be separated from ordinary income and expense reporting.

### 7.10 Financial Analytics

Provide:
- Income versus expenses.
- Spending by category.
- Monthly trends.
- Savings rate.
- Account balances.
- Budget utilization.
- Recurring commitments.
- Net worth history.
- Debt overview.
- Yearly reports.

Default currency: NPR.

Allow additional currencies.

No automatic bank integration is required.

## 8. DOCUMENTS MODULE

Use Supabase Storage for permanent document storage.

The application must not rely on permanent local file storage.

### 8.1 Default Categories

- Personal identity.
- Academic.
- Employment.
- Financial.
- Legal.
- Medical.
- Projects.
- Miscellaneous.

Support custom folders, subfolders and tags.

### 8.2 Document Metadata

Each document should support:
- Name.
- Description.
- Category.
- Storage object path.
- File type.
- File size.
- Upload date.
- Issue date.
- Expiration date.
- Tags.
- Notes.
- Version information.

### 8.3 Document Features

- Upload files.
- PDF preview.
- Image preview.
- Download.
- Search.
- Favourite.
- Archive.
- Version history.
- Expiration reminders.
- Soft deletion.
- Recoverable trash.

### 8.4 Academic Records

Provide academic organization by:
- Institution.
- Qualification.
- Semester.
- Examination.
- Result date.
- Academic document.

### 8.5 Storage Security

Use a private Supabase Storage bucket.

Implement:
- User-scoped Storage RLS.
- Authenticated uploads.
- Authenticated downloads.
- Short-lived signed URLs.
- File type validation.
- File size validation.
- Ownership checks.
- Orphaned-file cleanup.
- Secure deletion.

Store file metadata in PostgreSQL and actual file contents in Supabase Storage.

Do not store binary documents in PostgreSQL.

Temporary upload and viewing caches are permitted. Permanent local document storage is not the default.

Storage operations must handle partial failures between object uploads and metadata creation.

## 9. VAULT MODULE

### 9.1 Notes

Support:
- Rich-text notes.
- Markdown.
- Titles.
- Descriptions.
- Collections.
- Folders.
- Tags.
- Search.
- Favourites.
- Pinning.
- Archive.
- Related notes.

### 9.2 Journal

Support:
- Daily journal.
- Custom entries.
- Date-based browsing.
- Optional mood.
- Tags.
- Monthly overview.
- Yearly reflection.
- Search.

Provide optional reflection templates.

### 9.3 Memories

Support:
- Title.
- Description.
- Event date.
- Location.
- People involved.
- Related documents.
- Related notes.
- Tags.

Provide chronological timeline browsing.

### 9.4 Bookmarks

Support:
- URL.
- Title.
- Description.
- Domain.
- Collection.
- Tags.
- Date saved.
- Personal notes.

Manual URL entry and pasting are sufficient for v1.

### 9.5 Voice Notes

Explicitly excluded from v1.

Do not implement audio recording or voice transcription in this release.

## 10. UNIFIED REMINDER SYSTEM

Centralize reminder creation and scheduling.

Reminders can originate from:
- Tasks.
- Goals.
- Birthdays.
- Important dates.
- Documents.
- Financial obligations.
- Subscriptions.
- Personal reminders.

Use Expo Notifications for local device notifications.

Support recurring schedules, snoozing, dismissal and rescheduling.

Rebuild notification schedules when records change.

## 11. UNIFIED SEARCH

Search across:
- Tasks.
- Goals.
- Transactions.
- People.
- Documents.
- Notes.
- Journal entries.
- Memories.
- Bookmarks.

Document content OCR and advanced semantic search are deferred.

## 12. DATABASE ARCHITECTURE

Core:
- profiles.
- user_preferences.

Planning:
- tasks.
- subtasks.
- projects.
- goals.
- milestones.
- resolutions.
- habits.
- habit_schedules.
- habit_logs.

People and reminders:
- people.
- important_dates.
- reminders.
- notification_preferences.

Documents:
- document_folders.
- document_metadata.
- document_versions.

Finance:
- accounts.
- transactions.
- transaction_splits.
- categories.
- budgets.
- recurring_transactions.
- savings_goals.
- debts.
- debt_repayments.

Vault:
- collections.
- notes.
- bookmarks.
- journal_entries.
- memories.

Infrastructure:
- sync_outbox.
- sync_cursors.
- sync_conflicts.

Use UUID identifiers, foreign keys, appropriate indexes, UTC timestamps and integer minor currency units.

Every user-owned record must include user ownership enforcement.

## 13. CLOUD AND OFFLINE ARCHITECTURE

Use SQLite for local structured application data.

Use Supabase PostgreSQL as the cloud data store.

Use Supabase Storage for permanent document binaries.

Implement:
- Local-first writes.
- Outbox synchronization.
- Idempotent operations.
- Retry handling.
- Conflict detection.
- Soft-delete synchronization.
- Remote change retrieval.
- Manual synchronization.
- Foreground synchronization.
- Network restoration synchronization.

Document binaries must not be automatically downloaded for permanent offline storage.

## 14. PRIVACY AND SECURITY

- Private authentication.
- Row Level Security.
- Private document bucket.
- Secure session storage.
- No exposed service-role credentials.
- Environment-based configuration.
- User-scoped database access.
- User-scoped document access.
- Secure deletion.
- Data export.
- Recovery planning.

The application is for one private owner. Do not implement public registration or collaboration.

## 15. DESIGN SYSTEM

Design direction: Quiet Personalism.

The interface should be:
- Minimal.
- Premium.
- Calm.
- Personal.
- Readable.
- Consistent.

Use:
- Warm ivory light theme.
- Deep charcoal dark theme.
- Muted forest green accent.
- Restrained secondary colors.
- Clean sans-serif typography.
- Generous spacing.
- Subtle borders.
- Purposeful animation.
- Consistent outline icons.

Avoid excessive gradients, unnecessary glassmorphism, crowded dashboards and generic templates.

Light theme is the initial default.

## 16. EXPLICITLY DEFERRED FEATURES

- AI assistant.
- External LLM APIs.
- Local AI models.
- Voice notes.
- OCR.
- Automatic bank integrations.
- Automatic website extraction.
- Social features.
- Collaboration.
- Public profiles.

## 17. DEVELOPMENT PHASES

Phase 1:
- Expo foundation.
- Navigation.
- Design system.
- Authentication.
- SQLite.
- Supabase setup.
- Core architecture.

Phase 2:
- Tasks.
- Projects.
- Goals.
- Resolutions.
- Habits.
- Birthdays.
- Reminders.

Phase 3:
- Finance accounts.
- Transactions.
- Budgets.
- Savings.
- Recurring expenses.
- Debt tracking.
- Analytics.

Phase 4:
- Documents.
- Supabase Storage.
- Academic records.
- Document versioning.

Phase 5:
- Notes.
- Collections.
- Bookmarks.
- Journal.
- Memories.
- Timeline.

Phase 6:
- Unified dashboard.
- Search.
- Synchronization hardening.
- Notifications.
- Export and recovery.
- Testing and release.

## 18. ENGINEERING EXPECTATIONS

- Strict TypeScript.
- Feature-based architecture.
- Repository pattern.
- Reusable UI components.
- Zod validation.
- Unit and integration tests.
- Database migrations.
- Error handling.
- Accessible UI.
- Consistent naming.
- No unnecessary dependencies.
- No fake implementations.
- No secrets in source control.

## 19. ACCEPTANCE CRITERIA

The first production-ready version must allow the owner to:

1. Manage tasks and goals.
2. Track habits and yearly resolutions.
3. Save people and important birthdays.
4. Schedule personal reminders.
5. Track income and expenses.
6. Manage multiple financial accounts.
7. Create budgets and savings goals.
8. Track money owed and lent.
9. Upload and retrieve personal documents through Supabase Storage.
10. Organize academic results and certificates.
11. Create notes and collections.
12. Write and browse journal entries.
13. Preserve memories and milestones.
14. Search personal information.
15. Synchronize supported data across devices.
16. Use offline-supported features without losing local changes.
17. Export and recover personal information.

## 20. FINAL PRODUCT PRINCIPLE

The Rishav App must remain a personal product.

Do not over-engineer it into a multi-tenant SaaS platform.

Do not add features merely because they are technically possible.

Prioritize data integrity, privacy, excellent usability and long-term maintainability.

Every feature should answer one question:

Does this help the owner organize, understand, preserve or manage an aspect of their life?

If not, it does not belong in the initial product.