import type { CalendarKind } from '@/lib/calendar/preference';
import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso } from '@/lib/time';

import type { ResolutionData } from '../domain/schema';
import type { ResolutionHabitRow, ResolutionRow, ResolutionStatus } from '../domain/types';

export type ResolutionItem = ResolutionRow & { habit_ids: string[] };

async function withHabits(db: Db, rows: ResolutionRow[]): Promise<ResolutionItem[]> {
  if (rows.length === 0) return [];
  const links = await db.all<Pick<ResolutionHabitRow, 'resolution_id' | 'habit_id'>>(
    `SELECT l.resolution_id, l.habit_id FROM resolution_habits l
       JOIN habits h ON h.id = l.habit_id AND h.deleted_at IS NULL
     WHERE l.deleted_at IS NULL`,
  );
  return rows.map((r) => ({
    ...r,
    habit_ids: links.filter((l) => l.resolution_id === r.id).map((l) => l.habit_id),
  }));
}

export async function listResolutions(
  db: Db,
  year: number,
  calendar: CalendarKind = 'ad',
): Promise<ResolutionItem[]> {
  const rows = await db.all<ResolutionRow>(
    'SELECT * FROM resolutions WHERE year = ? AND calendar = ? AND deleted_at IS NULL ORDER BY position, created_at',
    [year, calendar],
  );
  return withHabits(db, rows);
}

export async function getResolution(db: Db, id: string): Promise<ResolutionItem | null> {
  const row = await db.get<ResolutionRow>(
    'SELECT * FROM resolutions WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  return row ? ((await withHabits(db, [row]))[0] ?? null) : null;
}

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** Makes the resolution's habit links match `habitIds`: adds new ones, removes dropped ones. */
async function syncLinks(tx: Tx, resolutionId: string, habitIds: readonly string[], now: Date) {
  const at = nowIso(now);
  const current = await tx.all<ResolutionHabitRow>(
    'SELECT * FROM resolution_habits WHERE resolution_id = ? AND deleted_at IS NULL',
    [resolutionId],
  );
  const wanted = new Set(habitIds);
  for (const link of current) {
    if (!wanted.has(link.habit_id)) {
      await saveAndQueue(
        tx,
        'resolution_habits',
        { ...link, deleted_at: at, updated_at: at },
        'delete',
        now,
      );
    }
  }
  const have = new Set(current.map((l) => l.habit_id));
  for (const habitId of wanted) {
    if (have.has(habitId)) continue;
    const row: ResolutionHabitRow = {
      id: newId(),
      resolution_id: resolutionId,
      habit_id: habitId,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    };
    await saveAndQueue(tx, 'resolution_habits', row, 'insert', now);
  }
}

export async function createResolution(
  db: Db,
  data: ResolutionData,
  now = new Date(),
): Promise<ResolutionRow> {
  return db.transaction(async (tx) => {
    const last = await tx.get<{ p: number | null }>(
      'SELECT max(position) AS p FROM resolutions WHERE year = ? AND calendar = ? AND deleted_at IS NULL',
      [data.year, data.calendar ?? 'ad'],
    );
    const at = nowIso(now);
    const row: ResolutionRow = {
      id: newId(),
      year: data.year,
      calendar: data.calendar ?? 'ad',
      title: data.title,
      description: data.description,
      goal_id: data.goal_id,
      status: 'open',
      position: (last?.p ?? 0) + 1,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    };
    await saveAndQueue(tx, 'resolutions', row, 'insert', now);
    await syncLinks(tx, row.id, data.habit_ids, now);
    return row;
  });
}

async function change(
  db: Db,
  id: string,
  patch: Partial<ResolutionRow>,
  now: Date,
  habitIds?: readonly string[],
) {
  return db.transaction(async (tx) => {
    const current = await tx.get<ResolutionRow>(
      'SELECT * FROM resolutions WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) throw new Error('That resolution no longer exists.');
    const row: ResolutionRow = { ...current, ...patch, updated_at: nowIso(now) };
    await saveAndQueue(tx, 'resolutions', row, 'update', now);
    if (habitIds) await syncLinks(tx, id, habitIds, now);
    return row;
  });
}

export const updateResolution = (db: Db, id: string, data: ResolutionData, now = new Date()) =>
  change(
    db,
    id,
    {
      year: data.year,
      calendar: data.calendar ?? 'ad',
      title: data.title,
      description: data.description,
      goal_id: data.goal_id,
    },
    now,
    data.habit_ids,
  );

export const setResolutionStatus = (
  db: Db,
  id: string,
  status: ResolutionStatus,
  now = new Date(),
) => change(db, id, { status }, now);

export async function deleteResolution(db: Db, id: string, now = new Date()): Promise<void> {
  await db.transaction(async (tx) => {
    const current = await tx.get<ResolutionRow>(
      'SELECT * FROM resolutions WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) return;
    await syncLinks(tx, id, [], now);
    const at = nowIso(now);
    await saveAndQueue(
      tx,
      'resolutions',
      { ...current, deleted_at: at, updated_at: at },
      'delete',
      now,
    );
  });
}
