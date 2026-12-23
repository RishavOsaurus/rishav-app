import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso } from '@/lib/time';

import type { DateData } from '../domain/schema';
import type { ImportantDateRow, PersonRow } from '../domain/types';

/** A person's anniversaries and custom dates (not the birthday), by month and day. */
export function listDates(db: Db, personId: string): Promise<ImportantDateRow[]> {
  return db.all<ImportantDateRow>(
    `SELECT * FROM important_dates
     WHERE person_id = ? AND kind != 'birthday' AND deleted_at IS NULL
     ORDER BY month, day, created_at`,
    [personId],
  );
}

export function getDate(db: Db, id: string): Promise<ImportantDateRow | null> {
  return db.get<ImportantDateRow>(
    'SELECT * FROM important_dates WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
}

export async function addDate(
  db: Db,
  personId: string,
  data: DateData,
  now = new Date(),
): Promise<ImportantDateRow> {
  return db.transaction(async (tx) => {
    const person = await tx.get<Pick<PersonRow, 'id'>>(
      'SELECT id FROM people WHERE id = ? AND deleted_at IS NULL',
      [personId],
    );
    if (!person) throw new Error('That person is no longer here.');
    const at = nowIso(now);
    const row: ImportantDateRow = {
      id: newId(),
      person_id: personId,
      kind: data.kind,
      label: data.label,
      ...data.date,
      remind: 1,
      alert_style: data.alert_style,
      remind_time: data.remind_time,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    };
    await saveAndQueue(tx, 'important_dates', row, 'insert', now);
    return row;
  });
}

async function change(db: Db, id: string, patch: Partial<ImportantDateRow>, now: Date) {
  return db.transaction(async (tx) => {
    const current = await tx.get<ImportantDateRow>(
      'SELECT * FROM important_dates WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) throw new Error('That date is no longer here.');
    const row: ImportantDateRow = { ...current, ...patch, updated_at: nowIso(now) };
    await saveAndQueue(tx, 'important_dates', row, 'update', now);
    return row;
  });
}

export const updateDate = (db: Db, id: string, data: DateData, now = new Date()) =>
  change(
    db,
    id,
    {
      kind: data.kind,
      label: data.label,
      ...data.date,
      alert_style: data.alert_style,
      remind_time: data.remind_time,
    },
    now,
  );

export const setDateRemind = (db: Db, id: string, on: boolean, now = new Date()) =>
  change(db, id, { remind: on ? 1 : 0 }, now);

export const deleteDate = (db: Db, id: string, now = new Date()) =>
  change(db, id, { deleted_at: nowIso(now) }, now);
