import type { Migration } from '../migrate';

/**
 * Migration 7: accounts, the owner's own categories, and transactions
 * (Phase 3a, PRD §7, §12).
 *
 * Same columns as the Supabase tables, minus user_id. Money is whole paisa
 * (INTEGER), never a decimal. A balance is never stored: it's the opening
 * balance plus the transactions. Built-in categories live in the app's code,
 * so `category` holds their key and `category_id` one of the owner's own.
 *
 * Down (manual, if ever needed; deletes these tables and their data):
 *   DROP TABLE transactions; DROP TABLE categories; DROP TABLE accounts;
 */
export const createMoneyTables: Migration = {
  version: 7,
  name: 'create money tables',
  sql: `
    CREATE TABLE accounts (
      id               TEXT PRIMARY KEY NOT NULL,
      name             TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
      type             TEXT NOT NULL CHECK (type IN
                         ('cash', 'bank', 'savings', 'wallet', 'investment', 'credit_card', 'other')),
      institution      TEXT CHECK (institution IS NULL OR length(institution) <= 100),
      currency         TEXT NOT NULL DEFAULT 'NPR' CHECK (length(currency) = 3),
      opening_balance  INTEGER NOT NULL DEFAULT 0
                       CHECK (opening_balance BETWEEN -100000000000000 AND 100000000000000),
      notes            TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
      archived_at      TEXT,
      created_at       TEXT NOT NULL,
      updated_at       TEXT NOT NULL,
      deleted_at       TEXT
    ) STRICT;

    CREATE TABLE categories (
      id          TEXT PRIMARY KEY NOT NULL,
      direction   TEXT NOT NULL CHECK (direction IN ('income', 'expense')),
      name        TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
      parent      TEXT CHECK (parent IS NULL OR length(parent) BETWEEN 1 AND 40),
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL,
      deleted_at  TEXT
    ) STRICT;

    CREATE TABLE transactions (
      id             TEXT PRIMARY KEY NOT NULL,
      type           TEXT NOT NULL CHECK (type IN
                       ('income', 'expense', 'transfer', 'refund', 'adjustment')),
      amount         INTEGER NOT NULL
                     CHECK (amount <> 0 AND amount BETWEEN -100000000000000 AND 100000000000000),
      account_id     TEXT NOT NULL REFERENCES accounts (id),
      to_account_id  TEXT REFERENCES accounts (id),
      day            TEXT NOT NULL
                     CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      time           TEXT CHECK (time IS NULL OR
                       (time GLOB '[0-2][0-9]:[0-5][0-9]' AND time < '24:00')),
      category       TEXT CHECK (category IS NULL OR length(category) BETWEEN 1 AND 40),
      category_id    TEXT REFERENCES categories (id),
      party          TEXT CHECK (party IS NULL OR length(party) <= 100),
      notes          TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
      created_at     TEXT NOT NULL,
      updated_at     TEXT NOT NULL,
      deleted_at     TEXT,
      -- Only a balance correction can be negative.
      CHECK (type = 'adjustment' OR amount > 0),
      -- A transfer has a second, different account; nothing else does.
      CHECK ((type = 'transfer') = (to_account_id IS NOT NULL)),
      CHECK (to_account_id IS NULL OR to_account_id <> account_id),
      -- Income, expenses and refunds have exactly one category; the others none.
      CHECK ((category IS NOT NULL) + (category_id IS NOT NULL)
             = (type IN ('income', 'expense', 'refund')))
    ) STRICT;
    CREATE INDEX transactions_by_day ON transactions (day) WHERE deleted_at IS NULL;
    CREATE INDEX transactions_by_account ON transactions (account_id) WHERE deleted_at IS NULL;
    CREATE INDEX transactions_by_to_account ON transactions (to_account_id)
      WHERE deleted_at IS NULL AND to_account_id IS NOT NULL;
  `,
};
