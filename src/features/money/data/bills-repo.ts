import type { Db } from '@/lib/db/database';
import { changeRow, deleteRow, insertRow } from '@/lib/db/rows';
import { dueReminders } from '@/lib/notifications/due-reminders';
import type { DesiredReminder } from '@/lib/notifications/reconcile';
import { nowIso, type LocalDate } from '@/lib/time';

import { followingDue, isActive } from '../domain/bills';
import type { BillData } from '../domain/planning-schema';
import type { BillRow, Paisa, TransactionRow } from '../domain/types';

export type BillItem = BillRow & { account_name: string; to_account_name: string | null };

const SELECT = `
  SELECT r.*, a.name AS account_name, b.name AS to_account_name
  FROM recurring_transactions r
    JOIN accounts a ON a.id = r.account_id
    LEFT JOIN accounts b ON b.id = r.to_account_id
  WHERE r.deleted_at IS NULL`;

/** Every bill, the soonest first. */
export const listBills = (db: Db): Promise<BillItem[]> =>
  db.all<BillItem>(`${SELECT} ORDER BY r.next_due, r.name COLLATE NOCASE, r.id`);
export const getBill = (db: Db, id: string): Promise<BillItem | null> =>
  db.get<BillItem>(`${SELECT} AND r.id = ?`, [id]);

const columns = ({ next_due, ...data }: BillData) => ({ ...data, next_due });

export const createBill = (db: Db, data: BillData, now = new Date()): Promise<BillRow> =>
  db.transaction((tx) =>
    insertRow<BillRow>(
      tx,
      'recurring_transactions',
      { ...columns(data), first_due: data.next_due, paused_at: null },
      now,
    ),
  );

/** Changing the day or the repeat starts counting again from the new day. */
export const updateBill = (db: Db, id: string, data: BillData, now = new Date()) =>
  db.transaction(async (tx) => {
    const old = await getBill(tx, id);
    if (!old) return null;
    const moved = old.next_due !== data.next_due || old.recurrence !== data.recurrence;
    const first_due = moved ? data.next_due : old.first_due;
    return changeRow<BillRow>(
      tx,
      'recurring_transactions',
      id,
      { ...columns(data), first_due },
      now,
    );
  });

export const setBillPaused = (db: Db, id: string, paused: boolean, now = new Date()) =>
  db.transaction((tx) =>
    changeRow<BillRow>(
      tx,
      'recurring_transactions',
      id,
      { paused_at: paused ? nowIso(now) : null },
      now,
    ),
  );

/** What was already paid stays in the history. */
export const deleteBill = (db: Db, id: string, now = new Date()) =>
  db.transaction((tx) => deleteRow(tx, 'recurring_transactions', id, now));

/**
 * Records a payment and moves on to the next due day, together. `due` is the
 * day being paid: a second tap finds the bill has already moved and does nothing.
 */
export const payBill = (
  db: Db,
  id: string,
  paid: { due: LocalDate; amount: Paisa; day: LocalDate },
  now = new Date(),
): Promise<TransactionRow | null> =>
  db.transaction(async (tx) => {
    const bill = await getBill(tx, id);
    if (!bill || bill.next_due !== paid.due) return null;
    const row = await insertRow<TransactionRow>(
      tx,
      'transactions',
      {
        type: bill.type,
        amount: paid.amount,
        account_id: bill.account_id,
        to_account_id: bill.to_account_id,
        day: paid.day,
        time: null,
        category: bill.category,
        category_id: bill.category_id,
        party: bill.type === 'transfer' ? null : bill.name,
        notes: null,
        tags: null,
        recurring_id: bill.id,
        document_id: null,
      },
      now,
    );
    await moveOn(tx, bill, now);
    return row;
  });

/** Moves on without recording a payment. */
export const skipBill = (db: Db, id: string, due: LocalDate, now = new Date()) =>
  db.transaction(async (tx) => {
    const bill = await getBill(tx, id);
    if (bill && bill.next_due === due) await moveOn(tx, bill, now);
  });

async function moveOn(tx: Db, bill: BillRow, now: Date) {
  const next_due = followingDue(bill);
  // An unreadable repeat can't be followed; pausing it is safer than looping on today.
  const patch = next_due ? { next_due } : { paused_at: nowIso(now) };
  await changeRow<BillRow>(tx, 'recurring_transactions', bill.id, patch, now);
}

export async function listBillReminders(db: Db, now: Date): Promise<DesiredReminder[]> {
  return (await listBills(db)).filter(isActive).flatMap((bill) =>
    dueReminders(
      {
        ...bill,
        page: { on: 'bill', id: bill.id },
        title: bill.name,
        day: bill.next_due,
        verb: bill.type === 'income' ? 'Expected' : 'Due',
      },
      now,
    ),
  );
}
