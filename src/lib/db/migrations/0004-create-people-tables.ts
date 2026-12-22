import type { Migration } from '../migrate';

/**
 * Migration 4: people and their important dates (Phase 2c, PRD §6.7, §12).
 *
 * Same columns as the Supabase tables, minus user_id. Every row has a UUID id,
 * UTC timestamps and a soft-delete column. A yearly date is stored as month,
 * day and an optional year (never an instant), so time zones can't move it.
 * A person's birthday is the important_dates row with kind 'birthday'; there
 * is at most one live one per person.
 *
 * Down (manual, if ever needed; deletes these tables and their data):
 *   DROP TABLE important_dates; DROP TABLE people;
 */
export const createPeopleTables: Migration = {
  version: 4,
  name: 'create people tables',
  sql: `
    CREATE TABLE people (
      id            TEXT PRIMARY KEY NOT NULL,
      name          TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
      relationship  TEXT CHECK (relationship IS NULL OR length(relationship) <= 50),
      category      TEXT NOT NULL DEFAULT 'other'
                    CHECK (category IN ('family', 'friends', 'work', 'other')),
      phone         TEXT CHECK (phone IS NULL OR length(phone) <= 40),
      email         TEXT CHECK (email IS NULL OR length(email) <= 254),
      notes         TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
      last_contact  TEXT,
      remind        INTEGER NOT NULL DEFAULT 1 CHECK (remind IN (0, 1)),
      created_at    TEXT NOT NULL,
      updated_at    TEXT NOT NULL,
      deleted_at    TEXT
    ) STRICT;
    CREATE INDEX people_by_name ON people (name) WHERE deleted_at IS NULL;

    CREATE TABLE important_dates (
      id          TEXT PRIMARY KEY NOT NULL,
      person_id   TEXT NOT NULL REFERENCES people (id),
      kind        TEXT NOT NULL CHECK (kind IN ('birthday', 'anniversary', 'custom')),
      label       TEXT CHECK (label IS NULL OR length(label) BETWEEN 1 AND 60),
      month       INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
      day         INTEGER NOT NULL CHECK (day BETWEEN 1 AND 31),
      year        INTEGER CHECK (year IS NULL OR year >= 1900),
      remind      INTEGER NOT NULL DEFAULT 1 CHECK (remind IN (0, 1)),
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL,
      deleted_at  TEXT
    ) STRICT;
    CREATE INDEX important_dates_by_person ON important_dates (person_id) WHERE deleted_at IS NULL;
    CREATE UNIQUE INDEX one_birthday_per_person ON important_dates (person_id)
      WHERE kind = 'birthday' AND deleted_at IS NULL;
  `,
};
