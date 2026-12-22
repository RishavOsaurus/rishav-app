import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso } from '@/lib/time';

import type { SubtaskRow } from '../domain/types';

export function listSubtasks(db: Db, taskId: string): Promise<SubtaskRow[]> {
  return db.all<SubtaskRow>(
    'SELECT * FROM subtasks WHERE task_id = ? AND deleted_at IS NULL ORDER BY position, created_at',
    [taskId],
  );
}

export async function addSubtask(
  db: Db,
  taskId: string,
  title: string,
  now = new Date(),
): Promise<SubtaskRow> {
  return db.transaction(async (tx) => {
    const last = await tx.get<{ p: number | null }>(
      'SELECT max(position) AS p FROM subtasks WHERE task_id = ? AND deleted_at IS NULL',
      [taskId],
    );
    const at = nowIso(now);
    const row: SubtaskRow = {
      id: newId(),
      task_id: taskId,
      title,
      done: 0,
      position: (last?.p ?? 0) + 1,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    };
    await saveAndQueue(tx, 'subtasks', row, 'insert', now);
    return row;
  });
}

async function change(
  db: Db,
  id: string,
  patch: (s: SubtaskRow) => Partial<SubtaskRow>,
  op: 'update' | 'delete',
  now: Date,
) {
  return db.transaction(async (tx) => {
    const current = await tx.get<SubtaskRow>(
      'SELECT * FROM subtasks WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) throw new Error('That subtask no longer exists.');
    const row = { ...current, ...patch(current), updated_at: nowIso(now) };
    await saveAndQueue(tx, 'subtasks', row, op, now);
    return row;
  });
}

export const renameSubtask = (db: Db, id: string, title: string, now = new Date()) =>
  change(db, id, () => ({ title }), 'update', now);

export const setSubtaskDone = (db: Db, id: string, done: boolean, now = new Date()) =>
  change(db, id, () => ({ done: done ? 1 : 0 }), 'update', now);

export const deleteSubtask = (db: Db, id: string, now = new Date()) =>
  change(db, id, () => ({ deleted_at: nowIso(now) }), 'delete', now);

/** Moves a subtask up or down one place by swapping positions with its neighbour. */
export async function moveSubtask(
  db: Db,
  id: string,
  direction: -1 | 1,
  now = new Date(),
): Promise<void> {
  await db.transaction(async (tx) => {
    const current = await tx.get<SubtaskRow>(
      'SELECT * FROM subtasks WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) return;
    const siblings = await listSubtasks(tx, current.task_id);
    const index = siblings.findIndex((s) => s.id === id);
    const other = siblings[index + direction];
    if (!other) return;
    const at = nowIso(now);
    // Re-number so equal positions can't make the swap a no-op.
    const order = siblings.map((s) => s.id);
    [order[index], order[index + direction]] = [order[index + direction], order[index]];
    for (const [i, sid] of order.entries()) {
      const s = siblings.find((x) => x.id === sid)!;
      if (s.position !== i + 1)
        await saveAndQueue(
          tx,
          'subtasks',
          { ...s, position: i + 1, updated_at: at },
          'update',
          now,
        );
    }
  });
}
