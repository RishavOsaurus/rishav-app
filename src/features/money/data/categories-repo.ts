import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso } from '@/lib/time';

import type { CategoryData } from '../domain/schema';
import type { CategoryRow } from '../domain/types';

/** The owner's own categories, A to Z. Deleted ones are included: old transactions still name them. */
export const allCategories = (db: Db): Promise<CategoryRow[]> =>
  db.all<CategoryRow>('SELECT * FROM categories ORDER BY name COLLATE NOCASE, created_at');

export async function createCategory(
  db: Db,
  data: CategoryData,
  now = new Date(),
): Promise<CategoryRow> {
  const at = nowIso(now);
  const row: CategoryRow = {
    id: newId(),
    ...data,
    created_at: at,
    updated_at: at,
    deleted_at: null,
  };
  await db.transaction((tx) => saveAndQueue(tx, 'categories', row, 'insert', now));
  return row;
}

async function change(db: Db, id: string, patch: Partial<CategoryRow>, now: Date) {
  await db.transaction(async (tx) => {
    const row = await tx.get<CategoryRow>(
      'SELECT * FROM categories WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!row) return;
    const op = patch.deleted_at ? 'delete' : 'update';
    await saveAndQueue(tx, 'categories', { ...row, ...patch, updated_at: nowIso(now) }, op, now);
  });
}

/** The direction stays: past transactions rely on it. */
export const updateCategory = (
  db: Db,
  id: string,
  { name, parent }: Pick<CategoryData, 'name' | 'parent'>,
  now = new Date(),
) => change(db, id, { name, parent }, now);

/** It stops being offered; transactions that use it keep its name. */
export const deleteCategory = (db: Db, id: string, now = new Date()) =>
  change(db, id, { deleted_at: nowIso(now) }, now);
