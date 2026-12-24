import type { Db, SqlValue } from '@/lib/db/database';
import { changeRow, deleteRow, insertRow } from '@/lib/db/rows';
import type { LocalDate } from '@/lib/time';

import type { TransactionData } from '../domain/schema';
import type { SplitRow, TransactionRow, TransactionType } from '../domain/types';

/** A transaction with its accounts' names (kept even when an account is archived). */
export type TransactionItem = TransactionRow & {
  account_name: string;
  to_account_name: string | null;
  /** JSON; read it with `partsOf`. */
  parts: string;
};

const SELECT = `
  SELECT t.*, a.name AS account_name, b.name AS to_account_name,
    (SELECT json_group_array(json_object(
       'category', s.category, 'category_id', s.category_id, 'amount', s.amount))
     FROM (SELECT * FROM transaction_splits
           WHERE transaction_id = t.id AND deleted_at IS NULL ORDER BY created_at, id) s) AS parts
  FROM transactions t
    JOIN accounts a ON a.id = t.account_id
    LEFT JOIN accounts b ON b.id = t.to_account_id
  WHERE t.deleted_at IS NULL`;
const NEWEST_FIRST = 'ORDER BY t.day DESC, t.created_at DESC, t.id';

export type TransactionFilters = {
  from?: LocalDate;
  to?: LocalDate;
  accountId?: string | null;
  type?: TransactionType | null;
  /** Only payments of this bill. */
  billId?: string;
  limit?: number;
};

export function listTransactions(
  db: Db,
  { from, to, accountId, type, billId, limit }: TransactionFilters = {},
): Promise<TransactionItem[]> {
  const where: string[] = [];
  const params: SqlValue[] = [];
  const add = (sql: string, ...values: SqlValue[]) => {
    where.push(sql);
    params.push(...values);
  };
  if (from) add('AND t.day >= ?', from);
  if (to) add('AND t.day <= ?', to);
  if (accountId) add('AND (t.account_id = ? OR t.to_account_id = ?)', accountId, accountId);
  if (type) add('AND t.type = ?', type);
  if (billId) add('AND t.recurring_id = ?', billId);
  const end = limit === undefined ? '' : 'LIMIT ?';
  if (limit !== undefined) params.push(limit);
  return db.all<TransactionItem>(`${SELECT} ${where.join(' ')} ${NEWEST_FIRST} ${end}`, params);
}

export const getTransaction = (db: Db, id: string): Promise<TransactionItem | null> =>
  db.get<TransactionItem>(`${SELECT} AND t.id = ?`, [id]);

/** The parts of a split transaction, as read with it; empty when it isn't split. */
export type SplitPart = Pick<SplitRow, 'category' | 'category_id' | 'amount'>;
export const partsOf = (tx: Pick<TransactionItem, 'parts'>): SplitPart[] =>
  JSON.parse(tx.parts) as SplitPart[];

export const createTransaction = (
  db: Db,
  { splits, ...data }: TransactionData,
  now = new Date(),
): Promise<TransactionRow> =>
  db.transaction(async (tx) => {
    const row = await insertRow<TransactionRow>(
      tx,
      'transactions',
      { ...data, time: null, recurring_id: null, document_id: null },
      now,
    );
    await addSplits(tx, row.id, splits, now);
    return row;
  });

/** A millisecond apart, so the parts keep their order, also after a restore. */
async function addSplits(tx: Db, transaction_id: string, parts: readonly SplitPart[], now: Date) {
  for (const [i, part] of parts.entries()) {
    const at = new Date(now.getTime() + i);
    await insertRow<SplitRow>(tx, 'transaction_splits', { transaction_id, ...part }, at);
  }
}

const liveSplits = (tx: Db, id: string) =>
  tx.all<SplitRow>(
    'SELECT * FROM transaction_splits WHERE transaction_id = ? AND deleted_at IS NULL',
    [id],
  );

export const updateTransaction = (
  db: Db,
  id: string,
  { splits, ...data }: TransactionData,
  now = new Date(),
): Promise<void> =>
  db.transaction(async (tx) => {
    if (!(await changeRow<TransactionRow>(tx, 'transactions', id, data, now))) return;
    for (const old of await liveSplits(tx, id)) {
      await deleteRow(tx, 'transaction_splits', old.id, now);
    }
    await addSplits(tx, id, splits, now);
  });

export const deleteTransaction = (db: Db, id: string, now = new Date()): Promise<void> =>
  db.transaction((tx) =>
    deleteRow(tx, 'transactions', id, now, [
      { table: 'transaction_splits', column: 'transaction_id' },
    ]),
  );

/** Links a transaction to its receipt in Documents, or removes the link. */
export const setReceipt = (db: Db, id: string, documentId: string | null, now = new Date()) =>
  db.transaction((tx) =>
    changeRow<TransactionRow>(tx, 'transactions', id, { document_id: documentId }, now),
  );
