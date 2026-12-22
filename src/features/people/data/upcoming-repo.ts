import type { Db } from '@/lib/db/database';
import { todayLocal, type LocalDate } from '@/lib/time';

import { upcoming, type Upcoming } from '../domain/annual';
import type { ImportantDateRow, PersonRow } from '../domain/types';

/** A date with its person's name and switches, as Upcoming and reminders need it. */
export type DateWithPerson = ImportantDateRow & {
  name: string;
  person_remind: number;
};

/** Every live date of every live person. */
export function allDates(db: Db): Promise<DateWithPerson[]> {
  return db.all<DateWithPerson>(
    `SELECT d.*, p.name AS name, p.remind AS person_remind
     FROM important_dates d JOIN people p ON p.id = d.person_id
     WHERE d.deleted_at IS NULL AND p.deleted_at IS NULL`,
  );
}

/** What's coming up, nearest first; within `days` days when given. */
export async function listUpcoming(
  db: Db,
  days?: number,
  today: LocalDate = todayLocal(),
): Promise<Upcoming<DateWithPerson>[]> {
  return upcoming(await allDates(db), today, days);
}

/** Whether there is anyone at all (Home shows an invitation when not). */
export async function hasPeople(db: Db): Promise<boolean> {
  const row = await db.get<Pick<PersonRow, 'id'>>(
    'SELECT id FROM people WHERE deleted_at IS NULL LIMIT 1',
  );
  return row !== null;
}
