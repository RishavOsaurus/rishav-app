import type { Migration } from '../migrate';

/**
 * Migration 9: bills, splits, budgets, savings goals and debts (Phase 3b, PRD §7.5–§7.9).
 *
 * Same columns as the Supabase tables, minus user_id. Money is whole paisa. Savings contributions, debts and repayments are never
 * income or expense; only a repayment's interest is.
 *
 * Down (manual, if ever needed; deletes these tables and their data):
 *   first drop transactions' tags, recurring_id and document_id columns, then
 *   DROP TABLE debt_repayments; DROP TABLE debts; DROP TABLE savings_contributions; DROP TABLE savings_goals; DROP TABLE budgets; DROP TABLE transaction_splits; DROP TABLE recurring_transactions;
 */
export const createMoneyPlanningTables: Migration = {
  version: 9,
  name: 'create money planning tables',
  sql: `
    CREATE TABLE recurring_transactions (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
      type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
      amount INTEGER NOT NULL CHECK (amount BETWEEN 1 AND 100000000000000),
      account_id TEXT NOT NULL REFERENCES accounts (id),
      to_account_id TEXT REFERENCES accounts (id),
      category TEXT CHECK (category IS NULL OR length(category) BETWEEN 1 AND 40),
      category_id TEXT REFERENCES categories (id),
      notes TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
      recurrence TEXT NOT NULL CHECK (length(recurrence) BETWEEN 1 AND 500),
      first_due TEXT NOT NULL CHECK (first_due GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      next_due TEXT NOT NULL CHECK (next_due GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      end_day TEXT CHECK (end_day IS NULL OR end_day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      remind INTEGER NOT NULL DEFAULT 1 CHECK (remind IN (0, 1)),
      remind_before INTEGER NOT NULL DEFAULT 1 CHECK (remind_before BETWEEN 0 AND 365),
      alert_style TEXT NOT NULL DEFAULT 'notification' CHECK (alert_style IN ('notification', 'alarm')),
      remind_time TEXT NOT NULL DEFAULT '09:00'
 CHECK (remind_time GLOB '[0-2][0-9]:[0-5][0-9]' AND remind_time < '24:00'),
      paused_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      CHECK ((type = 'transfer') = (to_account_id IS NOT NULL)),
      CHECK (to_account_id IS NULL OR to_account_id <> account_id),
      CHECK ((category IS NOT NULL) + (category_id IS NOT NULL) = (type <> 'transfer')),
      CHECK (next_due >= first_due)
    ) STRICT;
    CREATE INDEX recurring_transactions_by_account_id ON recurring_transactions (account_id) WHERE deleted_at IS NULL;
    CREATE INDEX recurring_transactions_by_to_account_id ON recurring_transactions (to_account_id) WHERE deleted_at IS NULL;
    CREATE INDEX recurring_transactions_by_category_id ON recurring_transactions (category_id) WHERE deleted_at IS NULL;
    CREATE INDEX recurring_transactions_by_next_due ON recurring_transactions (next_due) WHERE deleted_at IS NULL;
    CREATE TABLE transaction_splits (
      id TEXT PRIMARY KEY NOT NULL,
      transaction_id TEXT NOT NULL REFERENCES transactions (id),
      category TEXT CHECK (category IS NULL OR length(category) BETWEEN 1 AND 40),
      category_id TEXT REFERENCES categories (id),
      amount INTEGER NOT NULL CHECK (amount BETWEEN 1 AND 100000000000000),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      CHECK ((category IS NOT NULL) + (category_id IS NOT NULL) = 1)
    ) STRICT;
    CREATE INDEX transaction_splits_by_transaction_id ON transaction_splits (transaction_id) WHERE deleted_at IS NULL;
    CREATE INDEX transaction_splits_by_category_id ON transaction_splits (category_id) WHERE deleted_at IS NULL;
    CREATE TABLE budgets (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT CHECK (name IS NULL OR length(name) <= 60),
      category TEXT CHECK (category IS NULL OR length(category) BETWEEN 1 AND 40),
      category_id TEXT REFERENCES categories (id),
      amount INTEGER NOT NULL CHECK (amount BETWEEN 1 AND 100000000000000),
      period TEXT NOT NULL DEFAULT 'month' CHECK (period IN ('month', 'custom')),
      calendar TEXT NOT NULL DEFAULT 'ad' CHECK (calendar IN ('ad', 'bs')),
      start_day TEXT NOT NULL CHECK (start_day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      end_day TEXT CHECK (end_day IS NULL OR end_day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      rollover INTEGER NOT NULL DEFAULT 0 CHECK (rollover IN (0, 1)),
      alert_percent INTEGER CHECK (alert_percent IS NULL OR alert_percent BETWEEN 1 AND 100),
      archived_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      CHECK ((category IS NOT NULL) + (category_id IS NOT NULL) <= 1),
      CHECK ((period = 'custom') = (end_day IS NOT NULL)),
      CHECK (end_day IS NULL OR end_day >= start_day)
    ) STRICT;
    CREATE INDEX budgets_by_category_id ON budgets (category_id) WHERE deleted_at IS NULL;
    CREATE TABLE savings_goals (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
      target_amount INTEGER NOT NULL CHECK (target_amount BETWEEN 1 AND 100000000000000),
      target_day TEXT CHECK (target_day IS NULL OR target_day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      account_id TEXT REFERENCES accounts (id),
      notes TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
      finished_at TEXT,
      archived_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE INDEX savings_goals_by_account_id ON savings_goals (account_id) WHERE deleted_at IS NULL;
    CREATE TABLE savings_contributions (
      id TEXT PRIMARY KEY NOT NULL,
      goal_id TEXT NOT NULL REFERENCES savings_goals (id),
      amount INTEGER NOT NULL CHECK (amount <> 0 AND amount BETWEEN -100000000000000 AND 100000000000000),
      day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      notes TEXT CHECK (notes IS NULL OR length(notes) <= 500),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE INDEX savings_contributions_by_goal_id ON savings_contributions (goal_id) WHERE deleted_at IS NULL;
    CREATE TABLE debts (
      id TEXT PRIMARY KEY NOT NULL,
      direction TEXT NOT NULL CHECK (direction IN ('owe', 'lent')),
      person_id TEXT REFERENCES people (id),
      party TEXT NOT NULL CHECK (length(party) BETWEEN 1 AND 100),
      amount INTEGER NOT NULL CHECK (amount BETWEEN 1 AND 100000000000000),
      day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      due_day TEXT CHECK (due_day IS NULL OR due_day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      interest_bp INTEGER CHECK (interest_bp IS NULL OR interest_bp BETWEEN 0 AND 1000000),
      account_id TEXT REFERENCES accounts (id),
      notes TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
      remind INTEGER NOT NULL DEFAULT 1 CHECK (remind IN (0, 1)),
      remind_before INTEGER NOT NULL DEFAULT 1 CHECK (remind_before BETWEEN 0 AND 365),
      alert_style TEXT NOT NULL DEFAULT 'notification' CHECK (alert_style IN ('notification', 'alarm')),
      remind_time TEXT NOT NULL DEFAULT '09:00'
 CHECK (remind_time GLOB '[0-2][0-9]:[0-5][0-9]' AND remind_time < '24:00'),
      closed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE INDEX debts_by_person_id ON debts (person_id) WHERE deleted_at IS NULL;
    CREATE INDEX debts_by_account_id ON debts (account_id) WHERE deleted_at IS NULL;
    CREATE TABLE debt_repayments (
      id TEXT PRIMARY KEY NOT NULL,
      debt_id TEXT NOT NULL REFERENCES debts (id),
      amount INTEGER NOT NULL CHECK (amount BETWEEN 0 AND 100000000000000),
      interest INTEGER NOT NULL CHECK (interest BETWEEN 0 AND 100000000000000),
      day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      account_id TEXT REFERENCES accounts (id),
      notes TEXT CHECK (notes IS NULL OR length(notes) <= 500),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      CHECK (amount + interest > 0)
    ) STRICT;
    CREATE INDEX debt_repayments_by_debt_id ON debt_repayments (debt_id) WHERE deleted_at IS NULL;
    CREATE INDEX debt_repayments_by_account_id ON debt_repayments (account_id) WHERE deleted_at IS NULL;
    -- Optional extras on a transaction: tags, the bill it paid, and its receipt.
    ALTER TABLE transactions ADD COLUMN tags TEXT CHECK (tags IS NULL OR length(tags) <= 2000);
    ALTER TABLE transactions ADD COLUMN recurring_id TEXT REFERENCES recurring_transactions (id);
    ALTER TABLE transactions ADD COLUMN document_id TEXT REFERENCES documents (id);
  `,
};
