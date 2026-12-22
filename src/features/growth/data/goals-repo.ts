import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso, todayLocal } from '@/lib/time';

import { periodFor } from '../domain/progress';
import type { GoalData } from '../domain/schema';
import type { GoalRow, GoalStatus, MilestoneRow, ResolutionRow } from '../domain/types';

/** A goal with its milestone counts, for lists. */
export type GoalListItem = GoalRow & { milestones_done: number; milestones_total: number };

const LIST_SQL = `
  SELECT g.*,
    (SELECT count(*) FROM milestones m WHERE m.goal_id = g.id AND m.deleted_at IS NULL AND m.done = 1) AS milestones_done,
    (SELECT count(*) FROM milestones m WHERE m.goal_id = g.id AND m.deleted_at IS NULL) AS milestones_total
  FROM goals g WHERE g.deleted_at IS NULL`;

export function listGoals(
  db: Db,
  status: GoalStatus | 'finished' = 'active',
): Promise<GoalListItem[]> {
  return status === 'finished'
    ? db.all<GoalListItem>(`${LIST_SQL} AND g.status != 'active' ORDER BY g.finished_at DESC`)
    : db.all<GoalListItem>(`${LIST_SQL} AND g.status = ? ORDER BY g.position, g.created_at`, [
        status,
      ]);
}

export function getGoal(db: Db, id: string): Promise<GoalListItem | null> {
  return db.get<GoalListItem>(`${LIST_SQL} AND g.id = ?`, [id]);
}

const columns = (data: GoalData) => ({
  title: data.title,
  description: data.description,
  timeframe: data.timeframe,
  start_date: data.start_date,
  target_date: data.target_date,
  target_count: data.target_count,
  unit: data.unit,
});

export async function createGoal(db: Db, data: GoalData, now = new Date()): Promise<GoalRow> {
  return db.transaction(async (tx) => {
    const last = await tx.get<{ p: number | null }>(
      'SELECT max(position) AS p FROM goals WHERE deleted_at IS NULL',
    );
    const at = nowIso(now);
    const row: GoalRow = {
      id: newId(),
      ...columns(data),
      calendar: data.calendar ?? 'ad',
      period: periodFor(data.timeframe, todayLocal(now), data.calendar),
      current_count: 0,
      status: 'active',
      finished_at: null,
      position: (last?.p ?? 0) + 1,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    };
    await saveAndQueue(tx, 'goals', row, 'insert', now);
    return row;
  });
}

async function change(db: Db, id: string, patch: (g: GoalRow) => Partial<GoalRow>, now: Date) {
  return db.transaction(async (tx) => {
    const current = await tx.get<GoalRow>(
      'SELECT * FROM goals WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) throw new Error('That goal no longer exists.');
    const { milestones_done: _d, milestones_total: _t, ...stored } = current as GoalListItem;
    const row: GoalRow = { ...stored, ...patch(stored), updated_at: nowIso(now) };
    await saveAndQueue(tx, 'goals', row, 'update', now);
    return row;
  });
}

/** Saves the form. Changing the timeframe re-dates it to the current month or year. */
export const updateGoal = (db: Db, id: string, data: GoalData, now = new Date()) =>
  change(
    db,
    id,
    (g) =>
      g.timeframe === data.timeframe
        ? columns(data)
        : {
            ...columns(data),
            calendar: data.calendar ?? 'ad',
            period: periodFor(data.timeframe, todayLocal(now), data.calendar),
          },
    now,
  );

export const setGoalCount = (db: Db, id: string, count: number, now = new Date()) =>
  change(db, id, () => ({ current_count: Math.max(0, Math.round(count)) }), now);

/** Adds to (or takes from) the stored count in one transaction, never below 0. */
export const stepGoalCount = (db: Db, id: string, delta: number, now = new Date()) =>
  change(db, id, (g) => ({ current_count: Math.max(0, g.current_count + Math.round(delta)) }), now);

/** Achieved and dropped record when; back to active clears it. */
export const setGoalStatus = (db: Db, id: string, status: GoalStatus, now = new Date()) =>
  change(db, id, () => ({ status, finished_at: status === 'active' ? null : nowIso(now) }), now);

/** Deletes a goal and its steps; resolutions linked to it keep going without it. */
export async function deleteGoal(db: Db, id: string, now = new Date()): Promise<void> {
  await db.transaction(async (tx) => {
    const at = nowIso(now);
    const goal = await tx.get<GoalRow>('SELECT * FROM goals WHERE id = ? AND deleted_at IS NULL', [
      id,
    ]);
    if (!goal) return;
    const steps = await tx.all<MilestoneRow>(
      'SELECT * FROM milestones WHERE goal_id = ? AND deleted_at IS NULL',
      [id],
    );
    for (const s of steps) {
      await saveAndQueue(tx, 'milestones', { ...s, deleted_at: at, updated_at: at }, 'delete', now);
    }
    const linked = await tx.all<ResolutionRow>(
      'SELECT * FROM resolutions WHERE goal_id = ? AND deleted_at IS NULL',
      [id],
    );
    for (const r of linked) {
      await saveAndQueue(tx, 'resolutions', { ...r, goal_id: null, updated_at: at }, 'update', now);
    }
    await saveAndQueue(tx, 'goals', { ...goal, deleted_at: at, updated_at: at }, 'delete', now);
  });
}
