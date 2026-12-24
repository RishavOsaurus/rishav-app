import type { Db } from '@/lib/db/database';

import type { Line, Range } from '../domain/budgets';
import { debtEffect, repaymentEffect } from '../domain/debts';
import type { Change } from '../domain/reports';
import type { DebtDirection, DebtRow, Paisa, RepaymentRow } from '../domain/types';

/**
 * Everything that is income or spending: transactions (a split one as its
 * parts) and the interest part of repayments. Debts, what's paid off them,
 * transfers and corrections aren't in it (project rule 1).
 */
export const listLines = (db: Db, range?: Range): Promise<Line[]> => {
  const { from, to } = range ?? { from: '0000-01-01', to: '9999-12-31' };
  return db.all<Line>(
    `SELECT t.day, t.type, t.amount, t.category, t.category_id FROM transactions t
     WHERE t.deleted_at IS NULL AND t.type IN ('income', 'expense', 'refund')
       AND t.day BETWEEN ? AND ?
       AND NOT EXISTS (SELECT 1 FROM transaction_splits s
                       WHERE s.transaction_id = t.id AND s.deleted_at IS NULL)
     UNION ALL
     SELECT t.day, t.type, s.amount, s.category, s.category_id
     FROM transaction_splits s JOIN transactions t ON t.id = s.transaction_id
     WHERE s.deleted_at IS NULL AND t.deleted_at IS NULL AND t.day BETWEEN ? AND ?
     UNION ALL
     SELECT r.day, CASE d.direction WHEN 'owe' THEN 'expense' ELSE 'income' END, r.interest,
       CASE d.direction WHEN 'owe' THEN 'interest_paid' ELSE 'interest_earned' END, NULL
     FROM debt_repayments r JOIN debts d ON d.id = r.debt_id
     WHERE r.deleted_at IS NULL AND d.deleted_at IS NULL AND r.interest > 0
       AND r.day BETWEEN ? AND ?`,
    [from, to, from, to, from, to],
  );
};

/** What debts and repayments did to accounts. */
export type DebtMovement = {
  id: string;
  debt_id: string;
  account_id: string;
  day: string;
  party: string;
  direction: DebtDirection;
  amount: Paisa;
  repaid: boolean;
};

export async function listDebtMovements(db: Db): Promise<DebtMovement[]> {
  const debts = await db.all<DebtRow>('SELECT * FROM debts WHERE deleted_at IS NULL');
  const paid = await db.all<RepaymentRow & { party: string; direction: DebtDirection }>(
    `SELECT r.*, d.party, d.direction FROM debt_repayments r JOIN debts d ON d.id = r.debt_id
     WHERE r.deleted_at IS NULL AND d.deleted_at IS NULL`,
  );
  return [
    ...debts.map((d) => ({ ...d, debt_id: d.id, amount: debtEffect(d), repaid: false })),
    ...paid.map((r) => ({ ...r, amount: repaymentEffect(r.direction, r), repaid: true })),
  ]
    .filter((m) => m.account_id !== null)
    .map(({ id, debt_id, account_id, day, party, direction, amount, repaid }) => ({
      id,
      debt_id,
      account_id: account_id as string,
      day,
      party,
      direction,
      amount,
      repaid,
    }))
    .sort((a, b) => b.day.localeCompare(a.day) || a.id.localeCompare(b.id));
}

/**
 * What the owner started with, and everything that changed their worth since:
 * income, spending, corrections and interest. Borrowing changes nothing at
 * first (money in, but owed). A debt that touched no account is the exception:
 * owing it, or being owed it, is a change by itself.
 */
export async function listWorth(db: Db): Promise<{ opening: Paisa; changes: Change[] }> {
  const start = await db.get<{ total: Paisa }>(
    'SELECT coalesce(sum(opening_balance), 0) AS total FROM accounts WHERE deleted_at IS NULL',
  );
  const moves = await db.all<Change>(
    `SELECT day, CASE type WHEN 'expense' THEN -amount ELSE amount END AS amount
     FROM transactions WHERE deleted_at IS NULL AND type <> 'transfer'`,
  );
  const debts = await db.all<DebtRow>('SELECT * FROM debts WHERE deleted_at IS NULL');
  const paid = await db.all<RepaymentRow>('SELECT * FROM debt_repayments WHERE deleted_at IS NULL');
  const byId = new Map(debts.map((d) => [d.id, d]));
  const changes = [...moves];
  for (const d of debts) {
    const owed = -debtEffect(d);
    changes.push({ day: d.day, amount: owed + (d.account_id ? debtEffect(d) : 0) });
  }
  for (const debt of debts) {
    // Paying more than was owed doesn't make the debt negative.
    let left = debt.amount;
    const mine = paid
      .filter((r) => r.debt_id === debt.id)
      .sort((a, b) => a.day.localeCompare(b.day) || a.created_at.localeCompare(b.created_at));
    for (const r of mine) {
      const off = Math.min(left, r.amount);
      left -= off;
      const owed = debt.direction === 'owe' ? off : -off;
      const cash = r.account_id ? repaymentEffect(byId.get(debt.id)!.direction, r) : 0;
      changes.push({ day: r.day, amount: owed + cash });
    }
  }
  return { opening: start?.total ?? 0, changes: changes.filter((c) => c.amount !== 0) };
}
