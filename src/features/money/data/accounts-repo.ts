import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso, todayLocal } from '@/lib/time';

import type { AccountData } from '../domain/schema';
import { balances } from '../domain/totals';
import type { AccountRow, Paisa, TransactionRow } from '../domain/types';
import { listDebtMovements } from './lines-repo';

export type AccountItem = AccountRow & { balance: Paisa };

type Movement = Pick<TransactionRow, 'type' | 'amount' | 'account_id' | 'to_account_id'>;

/** Every account with its balance, archived ones last. */
export async function listAccounts(db: Db): Promise<AccountItem[]> {
  const accounts = await db.all<AccountRow>(
    `SELECT * FROM accounts WHERE deleted_at IS NULL
     ORDER BY archived_at IS NOT NULL, created_at, id`,
  );
  const movements = await db.all<Movement>(
    'SELECT type, amount, account_id, to_account_id FROM transactions WHERE deleted_at IS NULL',
  );
  // Borrowing, lending and repaying move money too, though never as income or spending.
  const debts = (await listDebtMovements(db)).map((m): Movement => ({
    type: 'adjustment',
    amount: m.amount,
    account_id: m.account_id,
    to_account_id: null,
  }));
  const now = balances(accounts, [...movements, ...debts]);
  return accounts.map((a) => ({ ...a, balance: now.get(a.id) ?? a.opening_balance }));
}

export async function getAccount(db: Db, id: string): Promise<AccountItem | null> {
  return (await listAccounts(db)).find((a) => a.id === id) ?? null;
}

export async function createAccount(
  db: Db,
  data: AccountData,
  now = new Date(),
): Promise<AccountRow> {
  const at = nowIso(now);
  const row: AccountRow = {
    id: newId(),
    ...data,
    currency: 'NPR',
    archived_at: null,
    created_at: at,
    updated_at: at,
    deleted_at: null,
  };
  await db.transaction((tx) => saveAndQueue(tx, 'accounts', row, 'insert', now));
  return row;
}

async function change(
  db: Db,
  id: string,
  patch: Partial<AccountRow>,
  now: Date,
  check?: (tx: Db) => Promise<void>,
): Promise<void> {
  await db.transaction(async (tx) => {
    const row = await tx.get<AccountRow>(
      'SELECT * FROM accounts WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!row) return;
    await check?.(tx);
    await saveAndQueue(
      tx,
      'accounts',
      { ...row, ...patch, updated_at: nowIso(now) },
      patch.deleted_at ? 'delete' : 'update',
      now,
    );
  });
}

export const updateAccount = (db: Db, id: string, data: AccountData, now = new Date()) =>
  change(db, id, data, now);

export const setArchived = (db: Db, id: string, archived: boolean, now = new Date()) =>
  change(db, id, { archived_at: archived ? nowIso(now) : null }, now);

export class AccountInUseError extends Error {
  constructor() {
    super('This account is in use. Archive it instead, so your history stays right.');
  }
}

/** Only an account nothing ever happened in can be deleted; others are archived. */
export const deleteAccount = (db: Db, id: string, now = new Date()) =>
  change(db, id, { deleted_at: nowIso(now) }, now, async (tx) => {
    const used = await tx.get(
      `SELECT 1 AS x FROM transactions
         WHERE deleted_at IS NULL AND (account_id = ? OR to_account_id = ?)
       UNION ALL SELECT 1 FROM recurring_transactions
         WHERE deleted_at IS NULL AND (account_id = ? OR to_account_id = ?)
       UNION ALL SELECT 1 FROM debts WHERE deleted_at IS NULL AND account_id = ?
       UNION ALL SELECT 1 FROM debt_repayments WHERE deleted_at IS NULL AND account_id = ?
       UNION ALL SELECT 1 FROM savings_goals WHERE deleted_at IS NULL AND account_id = ?
       LIMIT 1`,
      Array<string>(7).fill(id),
    );
    if (used) throw new AccountInUseError();
  });

/**
 * Makes the balance match the real one by recording the difference as a
 * correction. Does nothing when it already matches.
 */
export async function correctBalance(
  db: Db,
  id: string,
  actual: Paisa,
  now = new Date(),
): Promise<void> {
  await db.transaction(async (tx) => {
    const account = await getAccount(tx, id);
    if (!account || account.balance === actual) return;
    const at = nowIso(now);
    const row: TransactionRow = {
      id: newId(),
      type: 'adjustment',
      amount: actual - account.balance,
      account_id: id,
      to_account_id: null,
      day: todayLocal(now),
      time: null,
      category: null,
      category_id: null,
      party: null,
      notes: null,
      tags: null,
      recurring_id: null,
      document_id: null,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    };
    await saveAndQueue(tx, 'transactions', row, 'insert', now);
  });
}
