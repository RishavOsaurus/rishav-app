import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso } from '@/lib/time';

import type { MilestoneRow } from '../domain/types';

export function listMilestones(db: Db, goalId: string): Promise<MilestoneRow[]> {
  return db.all<MilestoneRow>(
    'SELECT * FROM milestones WHERE goal_id = ? AND deleted_at IS NULL ORDER BY position, created_at',
    [goalId],
  );
}

export async function addMilestone(
  db: Db,
  goalId: string,
  title: string,
  now = new Date(),
): Promise<MilestoneRow> {
  return db.transaction(async (tx) => {
    const last = await tx.get<{ p: number | null }>(
      'SELECT max(position) AS p FROM milestones WHERE goal_id = ? AND deleted_at IS NULL',
      [goalId],
    );
    const at = nowIso(now);
    const row: MilestoneRow = {
      id: newId(),
      goal_id: goalId,
      title,
      done: 0,
      position: (last?.p ?? 0) + 1,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    };
    await saveAndQueue(tx, 'milestones', row, 'insert', now);
    return row;
  });
}

async function change(
  db: Db,
  id: string,
  patch: Partial<MilestoneRow>,
  op: 'update' | 'delete',
  now: Date,
) {
  return db.transaction(async (tx) => {
    const current = await tx.get<MilestoneRow>(
      'SELECT * FROM milestones WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) throw new Error('That step no longer exists.');
    const row = { ...current, ...patch, updated_at: nowIso(now) };
    await saveAndQueue(tx, 'milestones', row, op, now);
    return row;
  });
}

export const renameMilestone = (db: Db, id: string, title: string, now = new Date()) =>
  change(db, id, { title }, 'update', now);

export const setMilestoneDone = (db: Db, id: string, done: boolean, now = new Date()) =>
  change(db, id, { done: done ? 1 : 0 }, 'update', now);

export const deleteMilestone = (db: Db, id: string, now = new Date()) =>
  change(db, id, { deleted_at: nowIso(now) }, 'delete', now);

/** Moves a step up or down one place by swapping positions with its neighbour. */
export async function moveMilestone(
  db: Db,
  id: string,
  direction: -1 | 1,
  now = new Date(),
): Promise<void> {
  await db.transaction(async (tx) => {
    const current = await tx.get<MilestoneRow>(
      'SELECT * FROM milestones WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) return;
    const siblings = await tx.all<MilestoneRow>(
      'SELECT * FROM milestones WHERE goal_id = ? AND deleted_at IS NULL ORDER BY position, created_at',
      [current.goal_id],
    );
    const index = siblings.findIndex((s) => s.id === id);
    const other = siblings[index + direction];
    if (!other) return;
    const at = nowIso(now);
    await saveAndQueue(
      tx,
      'milestones',
      { ...current, position: other.position, updated_at: at },
      'update',
      now,
    );
    await saveAndQueue(
      tx,
      'milestones',
      { ...other, position: current.position, updated_at: at },
      'update',
      now,
    );
  });
}
