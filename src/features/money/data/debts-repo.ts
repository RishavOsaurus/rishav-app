import type { Db } from '@/lib/db/database';
import { changeRow, deleteRow, insertRow } from '@/lib/db/rows';
import { dueReminders } from '@/lib/notifications/due-reminders';
import type { DesiredReminder } from '@/lib/notifications/reconcile';
import { nowIso } from '@/lib/time';

import { outstanding } from '../domain/debts';
import type { DebtData, RepaymentData } from '../domain/planning-schema';
import type { DebtRow, Paisa, RepaymentRow } from '../domain/types';

export type DebtItem = DebtRow & { outstanding: Paisa };

const withOutstanding = (debt: DebtRow, all: readonly RepaymentRow[]): DebtItem => ({
  ...debt,
  outstanding: outstanding(
    debt,
    all.filter((r) => r.debt_id === debt.id),
  ),
});

/** Open debts first, the soonest due on top; closed ones after. */
export async function listDebts(db: Db): Promise<DebtItem[]> {
  const debts = await db.all<DebtRow>(
    `SELECT * FROM debts WHERE deleted_at IS NULL
     ORDER BY closed_at IS NOT NULL, due_day IS NULL, due_day, day DESC, id`,
  );
  const paid = await db.all<RepaymentRow>('SELECT * FROM debt_repayments WHERE deleted_at IS NULL');
  return debts.map((d) => withOutstanding(d, paid));
}

export const listRepayments = (db: Db, debtId: string): Promise<RepaymentRow[]> =>
  db.all<RepaymentRow>(
    `SELECT * FROM debt_repayments WHERE debt_id = ? AND deleted_at IS NULL
     ORDER BY day DESC, created_at DESC, id`,
    [debtId],
  );

export async function getDebt(db: Db, id: string): Promise<DebtItem | null> {
  const debt = await db.get<DebtRow>('SELECT * FROM debts WHERE id = ? AND deleted_at IS NULL', [
    id,
  ]);
  return debt ? withOutstanding(debt, await listRepayments(db, id)) : null;
}

/** Closes the debt once it's all paid back, and opens it again if that changes. */
async function settle(tx: Db, id: string, now: Date) {
  const debt = await getDebt(tx, id);
  if (!debt) return;
  const paid = debt.outstanding === 0;
  if (paid === (debt.closed_at !== null)) return;
  await changeRow<DebtRow>(tx, 'debts', id, { closed_at: paid ? nowIso(now) : null }, now);
}

export const createDebt = (db: Db, data: DebtData, now = new Date()): Promise<DebtRow> =>
  db.transaction((tx) => insertRow<DebtRow>(tx, 'debts', { ...data, closed_at: null }, now));

export const updateDebt = (db: Db, id: string, data: DebtData, now = new Date()) =>
  db.transaction(async (tx) => {
    await changeRow<DebtRow>(tx, 'debts', id, data, now);
    await settle(tx, id, now);
  });

/** Its repayments go too, so the accounts go back to how they'd be without it. */
export const deleteDebt = (db: Db, id: string, now = new Date()) =>
  db.transaction((tx) =>
    deleteRow(tx, 'debts', id, now, [{ table: 'debt_repayments', column: 'debt_id' }]),
  );

export const addRepayment = (db: Db, debtId: string, data: RepaymentData, now = new Date()) =>
  db.transaction(async (tx) => {
    await insertRow<RepaymentRow>(tx, 'debt_repayments', { debt_id: debtId, ...data }, now);
    await settle(tx, debtId, now);
  });

export const deleteRepayment = (db: Db, repayment: RepaymentRow, now = new Date()) =>
  db.transaction(async (tx) => {
    await deleteRow(tx, 'debt_repayments', repayment.id, now);
    await settle(tx, repayment.debt_id, now);
  });

export async function listDebtReminders(db: Db, now: Date): Promise<DesiredReminder[]> {
  return (await listDebts(db)).flatMap((debt) =>
    debt.closed_at !== null || debt.due_day === null
      ? []
      : dueReminders(
          {
            ...debt,
            page: { on: 'debt', id: debt.id },
            title: debt.party,
            day: debt.due_day,
            verb: debt.direction === 'owe' ? 'To pay back' : 'Should pay you back',
          },
          now,
        ),
  );
}
