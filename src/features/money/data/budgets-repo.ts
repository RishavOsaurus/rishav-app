import type { Db } from '@/lib/db/database';
import { changeRow, deleteRow, insertRow } from '@/lib/db/rows';

import type { LocalDate } from '@/lib/time';

import { budgetName, budgetNow } from '../domain/budgets';
import type { BudgetData } from '../domain/planning-schema';
import type { BudgetRow } from '../domain/types';
import { allCategories } from './categories-repo';
import { listLines } from './lines-repo';

export const listBudgets = (db: Db): Promise<BudgetRow[]> =>
  db.all<BudgetRow>(
    `SELECT * FROM budgets WHERE deleted_at IS NULL
     ORDER BY category IS NOT NULL OR category_id IS NOT NULL, created_at, id`,
  );
export const createBudget = (db: Db, data: BudgetData, now = new Date()) =>
  db.transaction((tx) => insertRow<BudgetRow>(tx, 'budgets', { ...data, archived_at: null }, now));
export const updateBudget = (db: Db, id: string, data: BudgetData, now = new Date()) =>
  db.transaction((tx) => changeRow<BudgetRow>(tx, 'budgets', id, data, now));
export const deleteBudget = (db: Db, id: string, now = new Date()) =>
  db.transaction((tx) => deleteRow(tx, 'budgets', id, now));

/** Where every budget stands today. */
export async function listBudgetStates(db: Db, today: LocalDate) {
  const own = new Map((await allCategories(db)).map((c) => [c.id, c]));
  const lines = await listLines(db);
  return (await listBudgets(db)).map((budget) => ({
    id: budget.id,
    budget,
    name: budgetName(budget, own),
    ...budgetNow(budget, lines, own, today),
  }));
}
export type BudgetItem = Awaited<ReturnType<typeof listBudgetStates>>[number];
