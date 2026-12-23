import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso, todayLocal, type LocalDate } from '@/lib/time';

import { DEFAULT_REMIND_TIME, lastContactSchema, type PersonData } from '../domain/schema';
import type { AnnualDate, ImportantDateRow, PersonRow } from '../domain/types';

/** A person with their birthday (if any), for lists and the person page. */
export type PersonItem = PersonRow & { birthday: ImportantDateRow | null };

async function withBirthdays(db: Db, people: PersonRow[]): Promise<PersonItem[]> {
  if (people.length === 0) return [];
  const birthdays = await db.all<ImportantDateRow>(
    "SELECT * FROM important_dates WHERE kind = 'birthday' AND deleted_at IS NULL",
  );
  const byPerson = new Map(birthdays.map((b) => [b.person_id, b]));
  return people.map((p) => ({ ...p, birthday: byPerson.get(p.id) ?? null }));
}

/** Everyone, A to Z (ignoring case). */
export async function listPeople(db: Db): Promise<PersonItem[]> {
  const people = await db.all<PersonRow>(
    'SELECT * FROM people WHERE deleted_at IS NULL ORDER BY name COLLATE NOCASE, created_at',
  );
  return withBirthdays(db, people);
}

export async function getPerson(db: Db, id: string): Promise<PersonItem | null> {
  const person = await db.get<PersonRow>(
    'SELECT * FROM people WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  if (!person) return null;
  const birthday = await db.get<ImportantDateRow>(
    "SELECT * FROM important_dates WHERE person_id = ? AND kind = 'birthday' AND deleted_at IS NULL",
    [id],
  );
  return { ...person, birthday };
}

const columns = (data: PersonData) => ({
  name: data.name,
  relationship: data.relationship,
  category: data.category,
  phone: data.phone,
  email: data.email,
  notes: data.notes,
});

type Tx = Db;

/** Adds, changes or removes the person's one birthday row to match the form. */
async function saveBirthday(
  tx: Tx,
  personId: string,
  input: AnnualDate | null,
  reminder: PersonData['birthday_reminder'],
  now: Date,
) {
  const birthday = input && { ...input, calendar: input.calendar ?? 'ad' };
  const current = await tx.get<ImportantDateRow>(
    "SELECT * FROM important_dates WHERE person_id = ? AND kind = 'birthday' AND deleted_at IS NULL",
    [personId],
  );
  const at = nowIso(now);
  if (!birthday) {
    if (current) {
      await saveAndQueue(
        tx,
        'important_dates',
        { ...current, deleted_at: at, updated_at: at },
        'update',
        now,
      );
    }
    return;
  }
  if (current) {
    const { alert_style, remind_time } = reminder ?? current;
    if (
      current.calendar === birthday.calendar &&
      current.month === birthday.month &&
      current.day === birthday.day &&
      current.year === birthday.year &&
      current.alert_style === alert_style &&
      current.remind_time === remind_time
    ) {
      return;
    }
    await saveAndQueue(
      tx,
      'important_dates',
      { ...current, ...birthday, alert_style, remind_time, updated_at: at },
      'update',
      now,
    );
    return;
  }
  const row: ImportantDateRow = {
    id: newId(),
    person_id: personId,
    kind: 'birthday',
    label: null,
    ...birthday,
    remind: 1,
    alert_style: reminder?.alert_style ?? 'notification',
    remind_time: reminder?.remind_time ?? DEFAULT_REMIND_TIME,
    created_at: at,
    updated_at: at,
    deleted_at: null,
  };
  await saveAndQueue(tx, 'important_dates', row, 'insert', now);
}

export async function createPerson(db: Db, data: PersonData, now = new Date()): Promise<PersonRow> {
  return db.transaction(async (tx) => {
    const at = nowIso(now);
    const row: PersonRow = {
      id: newId(),
      ...columns(data),
      last_contact: null,
      remind: 1,
      created_at: at,
      updated_at: at,
      deleted_at: null,
    };
    await saveAndQueue(tx, 'people', row, 'insert', now);
    await saveBirthday(tx, row.id, data.birthday, data.birthday_reminder, now);
    return row;
  });
}

async function change(
  db: Db,
  id: string,
  patch: Partial<PersonRow>,
  now: Date,
  extra?: (tx: Tx) => Promise<void>,
) {
  return db.transaction(async (tx) => {
    const current = await tx.get<PersonRow>(
      'SELECT * FROM people WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) throw new Error('That person is no longer here.');
    const row: PersonRow = { ...current, ...patch, updated_at: nowIso(now) };
    await saveAndQueue(tx, 'people', row, 'update', now);
    await extra?.(tx);
    return row;
  });
}

export const updatePerson = (db: Db, id: string, data: PersonData, now = new Date()) =>
  change(db, id, columns(data), now, (tx) =>
    saveBirthday(tx, id, data.birthday, data.birthday_reminder, now),
  );

/** Records the last day the owner was in touch: today or a past day. */
export async function setLastContact(db: Db, id: string, day: LocalDate | null, now = new Date()) {
  if (day !== null) {
    const ok = lastContactSchema(todayLocal(now)).safeParse(day);
    if (!ok.success) throw new Error(ok.error.issues[0]?.message ?? 'Pick a valid date.');
  }
  return change(db, id, { last_contact: day }, now);
}

/** Turns all of a person's birthday and date reminders on or off. */
export const setPersonRemind = (db: Db, id: string, on: boolean, now = new Date()) =>
  change(db, id, { remind: on ? 1 : 0 }, now);

/** Deletes a person and all their dates (soft delete, so the backup follows). */
export async function deletePerson(db: Db, id: string, now = new Date()): Promise<void> {
  await db.transaction(async (tx) => {
    const at = nowIso(now);
    const dates = await tx.all<ImportantDateRow>(
      'SELECT * FROM important_dates WHERE person_id = ? AND deleted_at IS NULL',
      [id],
    );
    for (const d of dates) {
      await saveAndQueue(
        tx,
        'important_dates',
        { ...d, deleted_at: at, updated_at: at },
        'update',
        now,
      );
    }
    const person = await tx.get<PersonRow>(
      'SELECT * FROM people WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (person) {
      await saveAndQueue(
        tx,
        'people',
        { ...person, deleted_at: at, updated_at: at },
        'update',
        now,
      );
    }
  });
}
