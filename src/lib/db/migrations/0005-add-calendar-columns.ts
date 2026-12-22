import type { Migration } from '../migrate';

/**
 * Migration 5: dates that remember their calendar (Nepali calendar, part 2).
 *
 * - important_dates gains `calendar` ('ad' or 'bs'). Its month/day/year are
 *   numbers in that calendar. BS months run up to 32 days, so `day` now allows
 *   1–32. SQLite can't change a CHECK in place, so the table is rebuilt: a new
 *   table, every row copied (as 'ad', which is what they all are today), the
 *   old one dropped and the new one renamed, then the indexes made again.
 * - goals and resolutions gain `calendar`: a month or year goal's `period` and
 *   a resolution's `year` are in that calendar. Existing rows are 'ad'.
 *
 * Runs in the migration transaction: if anything fails, nothing changes.
 *
 * Down (manual, if ever needed; BS rows would need converting first):
 *   ALTER TABLE goals DROP COLUMN calendar;
 *   ALTER TABLE resolutions DROP COLUMN calendar;
 *   and rebuild important_dates as in migration 4, copying every column but calendar.
 */
export const addCalendarColumns: Migration = {
  version: 5,
  name: 'add calendar columns',
  sql: `
    CREATE TABLE important_dates_new (
      id          TEXT PRIMARY KEY NOT NULL,
      person_id   TEXT NOT NULL REFERENCES people (id),
      kind        TEXT NOT NULL CHECK (kind IN ('birthday', 'anniversary', 'custom')),
      label       TEXT CHECK (label IS NULL OR length(label) BETWEEN 1 AND 60),
      calendar    TEXT NOT NULL DEFAULT 'ad' CHECK (calendar IN ('ad', 'bs')),
      month       INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
      day         INTEGER NOT NULL CHECK (day BETWEEN 1 AND 32),
      year        INTEGER CHECK (year IS NULL OR year >= 1900),
      remind      INTEGER NOT NULL DEFAULT 1 CHECK (remind IN (0, 1)),
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL,
      deleted_at  TEXT
    ) STRICT;
    INSERT INTO important_dates_new
      (id, person_id, kind, label, calendar, month, day, year, remind, created_at, updated_at, deleted_at)
      SELECT id, person_id, kind, label, 'ad', month, day, year, remind, created_at, updated_at, deleted_at
      FROM important_dates;
    DROP TABLE important_dates;
    ALTER TABLE important_dates_new RENAME TO important_dates;
    CREATE INDEX important_dates_by_person ON important_dates (person_id) WHERE deleted_at IS NULL;
    CREATE UNIQUE INDEX one_birthday_per_person ON important_dates (person_id)
      WHERE kind = 'birthday' AND deleted_at IS NULL;

    ALTER TABLE goals ADD COLUMN calendar TEXT NOT NULL DEFAULT 'ad' CHECK (calendar IN ('ad', 'bs'));
    ALTER TABLE resolutions ADD COLUMN calendar TEXT NOT NULL DEFAULT 'ad' CHECK (calendar IN ('ad', 'bs'));
  `,
};
