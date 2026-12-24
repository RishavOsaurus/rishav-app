-- The Rishav App · Phase 3a · cloud backup of accounts, own categories and transactions
-- The same columns as on the phone, plus user_id. Each row is locked to its
-- owner with Row Level Security, and a transaction can only use its owner's
-- accounts and categories (two-column links on (id, user_id)).
--
-- Money is whole paisa (bigint), never a decimal. Balances are never stored.
--
-- The phone is the source of truth: it writes every row whole and sets
-- created_at / updated_at itself. Deleting is a soft delete (deleted_at set),
-- so there are no delete permissions at all.
--
-- Runs as one transaction: if anything fails, nothing is changed.
--
-- Down (manual, only if ever needed; deletes these tables and their data):
--   drop table if exists public.transactions, public.categories, public.accounts;

begin;

create table public.accounts (
  id              uuid primary key,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 60),
  type            text not null check (type in
                    ('cash', 'bank', 'savings', 'wallet', 'investment', 'credit_card', 'other')),
  institution     text check (institution is null or char_length(institution) <= 100),
  currency        text not null default 'NPR' check (char_length(currency) = 3),
  opening_balance bigint not null default 0
                  check (opening_balance between -100000000000000 and 100000000000000),
  notes           text check (notes is null or char_length(notes) <= 5000),
  archived_at     timestamptz,
  created_at      timestamptz not null,
  updated_at      timestamptz not null,
  deleted_at      timestamptz,
  unique (id, user_id)
);

create table public.categories (
  id         uuid primary key,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  direction  text not null check (direction in ('income', 'expense')),
  name       text not null check (char_length(name) between 1 and 40),
  -- The key of a built-in category this one sits under, if any.
  parent     text check (parent is null or char_length(parent) between 1 and 40),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  unique (id, user_id)
);

create table public.transactions (
  id            uuid primary key,
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type          text not null check (type in
                  ('income', 'expense', 'transfer', 'refund', 'adjustment')),
  amount        bigint not null
                check (amount <> 0 and amount between -100000000000000 and 100000000000000),
  account_id    uuid not null,
  to_account_id uuid,
  -- A calendar day on the phone, never an instant, so time zones can't move it.
  day           date not null,
  time          text check (time is null or time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  -- A built-in category's key, or one of the owner's own in category_id.
  category      text check (category is null or char_length(category) between 1 and 40),
  category_id   uuid,
  party         text check (party is null or char_length(party) <= 100),
  notes         text check (notes is null or char_length(notes) <= 5000),
  created_at    timestamptz not null,
  updated_at    timestamptz not null,
  deleted_at    timestamptz,
  constraint transactions_account_same_owner
    foreign key (account_id, user_id) references public.accounts (id, user_id),
  constraint transactions_to_account_same_owner
    foreign key (to_account_id, user_id) references public.accounts (id, user_id),
  constraint transactions_category_same_owner
    foreign key (category_id, user_id) references public.categories (id, user_id),
  constraint transactions_only_adjustment_negative check (type = 'adjustment' or amount > 0),
  constraint transactions_transfer_has_two_accounts
    check ((type = 'transfer') = (to_account_id is not null)),
  constraint transactions_accounts_differ
    check (to_account_id is null or to_account_id <> account_id),
  constraint transactions_one_category
    check (num_nonnulls(category, category_id)
           = case when type in ('income', 'expense', 'refund') then 1 else 0 end)
);

-- Every policy filters by user_id, and restore reads a table page by page.
create index accounts_user_id on public.accounts (user_id);
create index categories_user_id on public.categories (user_id);
create index transactions_user_id on public.transactions (user_id);
create index transactions_account_id on public.transactions (account_id);
create index transactions_to_account_id on public.transactions (to_account_id);
create index transactions_category_id on public.transactions (category_id);

-- ---------------------------------------------------------------------------
-- Row Level Security: a signed-in user reads, adds and changes only their own
-- rows, and can't hand a row to someone else. No delete policies.
-- ---------------------------------------------------------------------------
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;

create policy "accounts: owner can read" on public.accounts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "accounts: owner can insert" on public.accounts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "accounts: owner can update" on public.accounts for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "categories: owner can read" on public.categories for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "categories: owner can insert" on public.categories for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "categories: owner can update" on public.categories for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "transactions: owner can read" on public.transactions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "transactions: owner can insert" on public.transactions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "transactions: owner can update" on public.transactions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Signed-out visitors (anon) get nothing; signed-in users get exactly
-- read/insert/update, and RLS narrows that to their own rows.
revoke all on public.accounts, public.categories, public.transactions from anon, authenticated;
grant select, insert, update on public.accounts, public.categories, public.transactions
  to authenticated;

commit;
