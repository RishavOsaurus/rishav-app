import type { Db } from '@/lib/db/database';
import { changeRow, deleteRow, insertRow } from '@/lib/db/rows';
import { nowIso } from '@/lib/time';

import type { ContributionData, SavingsGoalData } from '../domain/planning-schema';
import type { ContributionRow, Paisa, SavingsGoalRow } from '../domain/types';

export type SavingsItem = SavingsGoalRow & { saved: Paisa; account_name: string | null };

const SELECT = `
  SELECT g.*, a.name AS account_name,
    (SELECT coalesce(sum(c.amount), 0) FROM savings_contributions c
      WHERE c.goal_id = g.id AND c.deleted_at IS NULL) AS saved
  FROM savings_goals g LEFT JOIN accounts a ON a.id = g.account_id
  WHERE g.deleted_at IS NULL`;

/** Unfinished first, the soonest target on top; archived ones last. */
export const listSavingsGoals = (db: Db): Promise<SavingsItem[]> =>
  db.all<SavingsItem>(
    `${SELECT} ORDER BY g.archived_at IS NOT NULL, g.finished_at IS NOT NULL,
       g.target_day IS NULL, g.target_day, g.created_at, g.id`,
  );
export const getSavingsGoal = (db: Db, id: string): Promise<SavingsItem | null> =>
  db.get<SavingsItem>(`${SELECT} AND g.id = ?`, [id]);
export const listContributions = (db: Db, goalId: string): Promise<ContributionRow[]> =>
  db.all<ContributionRow>(
    `SELECT * FROM savings_contributions WHERE goal_id = ? AND deleted_at IS NULL
     ORDER BY day DESC, created_at DESC, id`,
    [goalId],
  );

/** Marks the goal reached, or not any more. */
async function settle(tx: Db, id: string, now: Date) {
  const goal = await getSavingsGoal(tx, id);
  if (!goal) return;
  const reached = goal.saved >= goal.target_amount;
  if (reached === (goal.finished_at !== null)) return;
  const finished_at = reached ? nowIso(now) : null;
  await changeRow<SavingsGoalRow>(tx, 'savings_goals', id, { finished_at }, now);
}

export const createSavingsGoal = (db: Db, data: SavingsGoalData, now = new Date()) =>
  db.transaction((tx) =>
    insertRow<SavingsGoalRow>(
      tx,
      'savings_goals',
      { ...data, finished_at: null, archived_at: null },
      now,
    ),
  );
export const updateSavingsGoal = (db: Db, id: string, data: SavingsGoalData, now = new Date()) =>
  db.transaction(async (tx) => {
    await changeRow<SavingsGoalRow>(tx, 'savings_goals', id, data, now);
    await settle(tx, id, now);
  });
export const setSavingsArchived = (db: Db, id: string, archived: boolean, now = new Date()) =>
  db.transaction((tx) =>
    changeRow<SavingsGoalRow>(
      tx,
      'savings_goals',
      id,
      { archived_at: archived ? nowIso(now) : null },
      now,
    ),
  );
export const deleteSavingsGoal = (db: Db, id: string, now = new Date()) =>
  db.transaction((tx) =>
    deleteRow(tx, 'savings_goals', id, now, [
      { table: 'savings_contributions', column: 'goal_id' },
    ]),
  );

export const addContribution = (db: Db, goalId: string, data: ContributionData, now = new Date()) =>
  db.transaction(async (tx) => {
    await insertRow<ContributionRow>(
      tx,
      'savings_contributions',
      { goal_id: goalId, ...data },
      now,
    );
    await settle(tx, goalId, now);
  });
export const deleteContribution = (db: Db, row: ContributionRow, now = new Date()) =>
  db.transaction(async (tx) => {
    await deleteRow(tx, 'savings_contributions', row.id, now);
    await settle(tx, row.goal_id, now);
  });
