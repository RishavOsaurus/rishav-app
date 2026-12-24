-- The Rishav App: bills, splits, budgets, savings goals and debts (Phase 3b, PRD section 7.5-section 7.9)
-- The same columns as on the phone, plus user_id. Links only reach the same
-- owner's rows. Deleting is a soft delete. Runs as one transaction: if
-- anything fails, nothing is changed.
--
-- Down (manual, only if ever needed; deletes these tables and their data):
--   first drop transactions' tags, recurring_id and document_id, then
--   drop table if exists public.debt_repayments, public.debts, public.savings_contributions, public.savings_goals, public.budgets, public.transaction_splits, public.recurring_transactions;

begin;

-- Splits link to a transaction and its owner together, which needs this key.
alter table public.transactions add constraint transactions_id_owner unique (id, user_id);

create table public.recurring_transactions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  type text not null check (type in ('income', 'expense', 'transfer')),
  amount bigint not null check (amount between 1 and 100000000000000),
  account_id uuid not null,
  to_account_id uuid,
  category text check (category is null or char_length(category) between 1 and 40),
  category_id uuid,
  notes text check (notes is null or char_length(notes) <= 5000),
  recurrence text not null check (char_length(recurrence) between 1 and 500),
  first_due date not null,
  next_due date not null,
  end_day date,
  remind smallint not null default 1 check (remind in (0, 1)),
  remind_before integer not null default 1 check (remind_before between 0 and 365),
  alert_style text not null default 'notification' check (alert_style in ('notification', 'alarm')),
  remind_time text not null default '09:00' check (remind_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  paused_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint recurring_transactions_account_id_same_owner
    foreign key (account_id, user_id) references public.accounts (id, user_id),
  constraint recurring_transactions_to_account_id_same_owner
    foreign key (to_account_id, user_id) references public.accounts (id, user_id),
  constraint recurring_transactions_category_id_same_owner
    foreign key (category_id, user_id) references public.categories (id, user_id),
  check ((type = 'transfer') = (to_account_id is not null)),
  check (to_account_id is null or to_account_id <> account_id),
  check (num_nonnulls(category, category_id) = case when type <> 'transfer' then 1 else 0 end),
  check (next_due >= first_due)
);
create index recurring_transactions_user_id on public.recurring_transactions (user_id);
create index recurring_transactions_account_id on public.recurring_transactions (account_id);
create index recurring_transactions_to_account_id on public.recurring_transactions (to_account_id);
create index recurring_transactions_category_id on public.recurring_transactions (category_id);

create table public.transaction_splits (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  transaction_id uuid not null,
  category text check (category is null or char_length(category) between 1 and 40),
  category_id uuid,
  amount bigint not null check (amount between 1 and 100000000000000),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint transaction_splits_transaction_id_same_owner
    foreign key (transaction_id, user_id) references public.transactions (id, user_id),
  constraint transaction_splits_category_id_same_owner
    foreign key (category_id, user_id) references public.categories (id, user_id),
  check (num_nonnulls(category, category_id) = 1)
);
create index transaction_splits_user_id on public.transaction_splits (user_id);
create index transaction_splits_transaction_id on public.transaction_splits (transaction_id);
create index transaction_splits_category_id on public.transaction_splits (category_id);

create table public.budgets (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text check (name is null or char_length(name) <= 60),
  category text check (category is null or char_length(category) between 1 and 40),
  category_id uuid,
  amount bigint not null check (amount between 1 and 100000000000000),
  period text not null default 'month' check (period in ('month', 'custom')),
  calendar text not null default 'ad' check (calendar in ('ad', 'bs')),
  start_day date not null,
  end_day date,
  rollover smallint not null default 0 check (rollover in (0, 1)),
  alert_percent integer check (alert_percent is null or alert_percent between 1 and 100),
  archived_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint budgets_category_id_same_owner
    foreign key (category_id, user_id) references public.categories (id, user_id),
  check (num_nonnulls(category, category_id) <= 1),
  check ((period = 'custom') = (end_day is not null)),
  check (end_day is null or end_day >= start_day)
);
create index budgets_user_id on public.budgets (user_id);
create index budgets_category_id on public.budgets (category_id);

create table public.savings_goals (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  target_amount bigint not null check (target_amount between 1 and 100000000000000),
  target_day date,
  account_id uuid,
  notes text check (notes is null or char_length(notes) <= 5000),
  finished_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint savings_goals_account_id_same_owner
    foreign key (account_id, user_id) references public.accounts (id, user_id)
);
create index savings_goals_user_id on public.savings_goals (user_id);
create index savings_goals_account_id on public.savings_goals (account_id);

create table public.savings_contributions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null,
  amount bigint not null check (amount <> 0 and amount between -100000000000000 and 100000000000000),
  day date not null,
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint savings_contributions_goal_id_same_owner
    foreign key (goal_id, user_id) references public.savings_goals (id, user_id)
);
create index savings_contributions_user_id on public.savings_contributions (user_id);
create index savings_contributions_goal_id on public.savings_contributions (goal_id);

create table public.debts (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  direction text not null check (direction in ('owe', 'lent')),
  person_id uuid,
  party text not null check (char_length(party) between 1 and 100),
  amount bigint not null check (amount between 1 and 100000000000000),
  day date not null,
  due_day date,
  interest_bp integer check (interest_bp is null or interest_bp between 0 and 1000000),
  account_id uuid,
  notes text check (notes is null or char_length(notes) <= 5000),
  remind smallint not null default 1 check (remind in (0, 1)),
  remind_before integer not null default 1 check (remind_before between 0 and 365),
  alert_style text not null default 'notification' check (alert_style in ('notification', 'alarm')),
  remind_time text not null default '09:00' check (remind_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  closed_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint debts_person_id_same_owner
    foreign key (person_id, user_id) references public.people (id, user_id),
  constraint debts_account_id_same_owner
    foreign key (account_id, user_id) references public.accounts (id, user_id)
);
create index debts_user_id on public.debts (user_id);
create index debts_person_id on public.debts (person_id);
create index debts_account_id on public.debts (account_id);

create table public.debt_repayments (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  debt_id uuid not null,
  amount bigint not null check (amount between 0 and 100000000000000),
  interest bigint not null check (interest between 0 and 100000000000000),
  day date not null,
  account_id uuid,
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id),
  constraint debt_repayments_debt_id_same_owner
    foreign key (debt_id, user_id) references public.debts (id, user_id),
  constraint debt_repayments_account_id_same_owner
    foreign key (account_id, user_id) references public.accounts (id, user_id),
  check (amount + interest > 0)
);
create index debt_repayments_user_id on public.debt_repayments (user_id);
create index debt_repayments_debt_id on public.debt_repayments (debt_id);
create index debt_repayments_account_id on public.debt_repayments (account_id);

-- Optional extras on a transaction: tags, the bill it paid, and its receipt.
alter table public.transactions
  add column tags text check (tags is null or char_length(tags) <= 2000),
  add column recurring_id uuid,
  add column document_id uuid,
  add constraint transactions_recurring_same_owner
    foreign key (recurring_id, user_id) references public.recurring_transactions (id, user_id),
  add constraint transactions_document_same_owner
    foreign key (document_id, user_id) references public.documents (id, user_id);
create index transactions_recurring_id on public.transactions (recurring_id);
create index transactions_document_id on public.transactions (document_id);

-- Row Level Security: only the owner reads, adds and changes rows. No deletes.
alter table public.recurring_transactions enable row level security;
create policy "recurring_transactions: owner can read" on public.recurring_transactions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "recurring_transactions: owner can insert" on public.recurring_transactions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "recurring_transactions: owner can update" on public.recurring_transactions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.recurring_transactions from anon, authenticated;
grant select, insert, update on public.recurring_transactions to authenticated;

alter table public.transaction_splits enable row level security;
create policy "transaction_splits: owner can read" on public.transaction_splits for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "transaction_splits: owner can insert" on public.transaction_splits for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "transaction_splits: owner can update" on public.transaction_splits for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.transaction_splits from anon, authenticated;
grant select, insert, update on public.transaction_splits to authenticated;

alter table public.budgets enable row level security;
create policy "budgets: owner can read" on public.budgets for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "budgets: owner can insert" on public.budgets for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "budgets: owner can update" on public.budgets for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.budgets from anon, authenticated;
grant select, insert, update on public.budgets to authenticated;

alter table public.savings_goals enable row level security;
create policy "savings_goals: owner can read" on public.savings_goals for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "savings_goals: owner can insert" on public.savings_goals for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "savings_goals: owner can update" on public.savings_goals for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.savings_goals from anon, authenticated;
grant select, insert, update on public.savings_goals to authenticated;

alter table public.savings_contributions enable row level security;
create policy "savings_contributions: owner can read" on public.savings_contributions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "savings_contributions: owner can insert" on public.savings_contributions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "savings_contributions: owner can update" on public.savings_contributions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.savings_contributions from anon, authenticated;
grant select, insert, update on public.savings_contributions to authenticated;

alter table public.debts enable row level security;
create policy "debts: owner can read" on public.debts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "debts: owner can insert" on public.debts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "debts: owner can update" on public.debts for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.debts from anon, authenticated;
grant select, insert, update on public.debts to authenticated;

alter table public.debt_repayments enable row level security;
create policy "debt_repayments: owner can read" on public.debt_repayments for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "debt_repayments: owner can insert" on public.debt_repayments for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "debt_repayments: owner can update" on public.debt_repayments for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.debt_repayments from anon, authenticated;
grant select, insert, update on public.debt_repayments to authenticated;

commit;
