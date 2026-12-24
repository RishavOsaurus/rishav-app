import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue, type SyncedRow, type SyncedTable } from '@/lib/sync/outbox';
import { nowIso } from '@/lib/time';

type Stamps = 'id' | 'created_at' | 'updated_at' | 'deleted_at';

/** Adds a row and queues it for backup, inside the caller's transaction. */
export async function insertRow<T extends SyncedRow>(
  tx: Db,
  table: SyncedTable,
  /** An `id` only when something else already uses it, like a file's folder. */
  data: Omit<T, Stamps> & { id?: string },
  now: Date,
): Promise<T> {
  const at = nowIso(now);
  const row = {
    id: newId(),
    ...data,
    created_at: at,
    updated_at: at,
    deleted_at: null,
  } as unknown as T;
  await saveAndQueue(tx, table, row, 'insert', now);
  return row;
}

/** Changes a live row and queues it; a row that's gone is left alone. Returns the new row. */
export async function changeRow<T extends SyncedRow>(
  tx: Db,
  table: SyncedTable,
  id: string,
  patch: Partial<T>,
  now: Date,
): Promise<T | null> {
  const row = await tx.get<T>(`SELECT * FROM ${table} WHERE id = ? AND deleted_at IS NULL`, [id]);
  if (!row) return null;
  const next = { ...row, ...patch, updated_at: nowIso(now) };
  await saveAndQueue(tx, table, next, patch.deleted_at ? 'delete' : 'update', now);
  return next;
}

/** Soft-deletes a row, and the live rows of `children` that point to it. */
export async function deleteRow(
  tx: Db,
  table: SyncedTable,
  id: string,
  now: Date,
  children: readonly { table: SyncedTable; column: string }[] = [],
): Promise<void> {
  const gone = { deleted_at: nowIso(now) } as Partial<SyncedRow>;
  for (const child of children) {
    // Table and column names come from our own code, never from input.
    const rows = await tx.all<{ id: string }>(
      `SELECT id FROM ${child.table} WHERE ${child.column} = ? AND deleted_at IS NULL`,
      [id],
    );
    for (const row of rows) await changeRow(tx, child.table, row.id, gone, now);
  }
  await changeRow(tx, table, id, gone, now);
}
