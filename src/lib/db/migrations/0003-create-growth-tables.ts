import type { Migration } from '../migrate';

/**
 * Migration 3: goals, milestones, habits, habit logs and resolutions
 * (Phase 2b, PRD §6.3, §6.4, §6.5, §12).
 *
 * Same columns as the Supabase tables, minus user_id. Every row has a UUID id,
 * UTC timestamps and a soft-delete column. Habit days and goal dates are local
 * calendar dates (YYYY-MM-DD); a habit's schedule and pauses are JSON text.
 * A habit has one log row per day: un-ticking sets its count to 0.
 *
 * Down (manual, if ever needed; deletes these tables and their data):
 *   DROP TABLE resolution_habits; DROP TABLE resolutions; DROP TABLE habit_logs;
 *   DROP TABLE habits; DROP TABLE milestones; DROP TABLE goals;
 */
export const createGrowthTables: Migration = {
  version: 3,
  name: 'create growth tables',
  sql: `
    CREATE TABLE goals (
      id             TEXT PRIMARY KEY NOT NULL,
      title          TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
      description    TEXT CHECK (description IS NULL OR length(description) <= 5000),
      timeframe      TEXT NOT NULL CHECK (timeframe IN ('month', 'year', 'long')),
      period         TEXT,
      start_date     TEXT,
      target_date    TEXT,
      target_count   INTEGER CHECK (target_count IS NULL OR target_count >= 1),
      current_count  INTEGER NOT NULL DEFAULT 0 CHECK (current_count >= 0),
      unit           TEXT CHECK (unit IS NULL OR length(unit) <= 20),
      status         TEXT NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'achieved', 'dropped')),
      finished_at    TEXT,
      position       REAL NOT NULL DEFAULT 0,
      created_at     TEXT NOT NULL,
      updated_at     TEXT NOT NULL,
      deleted_at     TEXT
    ) STRICT;
    CREATE INDEX goals_by_status ON goals (status, timeframe) WHERE deleted_at IS NULL;

    CREATE TABLE milestones (
      id          TEXT PRIMARY KEY NOT NULL,
      goal_id     TEXT NOT NULL REFERENCES goals (id),
      title       TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
      done        INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
      position    REAL NOT NULL DEFAULT 0,
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL,
      deleted_at  TEXT
    ) STRICT;
    CREATE INDEX milestones_by_goal ON milestones (goal_id) WHERE deleted_at IS NULL;

    CREATE TABLE habits (
      id             TEXT PRIMARY KEY NOT NULL,
      name           TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
      description    TEXT CHECK (description IS NULL OR length(description) <= 2000),
      target         INTEGER NOT NULL DEFAULT 1 CHECK (target BETWEEN 1 AND 999),
      unit           TEXT CHECK (unit IS NULL OR length(unit) <= 20),
      schedule       TEXT NOT NULL DEFAULT '{"kind":"daily"}',
      reminder_time  TEXT,
      pauses         TEXT NOT NULL DEFAULT '[]',
      archived_at    TEXT,
      position       REAL NOT NULL DEFAULT 0,
      created_at     TEXT NOT NULL,
      updated_at     TEXT NOT NULL,
      deleted_at     TEXT
    ) STRICT;

    CREATE TABLE habit_logs (
      id          TEXT PRIMARY KEY NOT NULL,
      habit_id    TEXT NOT NULL REFERENCES habits (id),
      day         TEXT NOT NULL,
      count       INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL,
      deleted_at  TEXT
    ) STRICT;
    -- One row per habit per day.
    CREATE UNIQUE INDEX habit_logs_one_per_day ON habit_logs (habit_id, day);

    CREATE TABLE resolutions (
      id           TEXT PRIMARY KEY NOT NULL,
      year         INTEGER NOT NULL CHECK (year BETWEEN 2000 AND 2100),
      title        TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
      description  TEXT CHECK (description IS NULL OR length(description) <= 5000),
      goal_id      TEXT REFERENCES goals (id),
      status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'kept', 'not_kept')),
      position     REAL NOT NULL DEFAULT 0,
      created_at   TEXT NOT NULL,
      updated_at   TEXT NOT NULL,
      deleted_at   TEXT
    ) STRICT;
    CREATE INDEX resolutions_by_year ON resolutions (year) WHERE deleted_at IS NULL;

    CREATE TABLE resolution_habits (
      id             TEXT PRIMARY KEY NOT NULL,
      resolution_id  TEXT NOT NULL REFERENCES resolutions (id),
      habit_id       TEXT NOT NULL REFERENCES habits (id),
      created_at     TEXT NOT NULL,
      updated_at     TEXT NOT NULL,
      deleted_at     TEXT
    ) STRICT;
    CREATE INDEX resolution_habits_by_resolution ON resolution_habits (resolution_id)
      WHERE deleted_at IS NULL;
  `,
};
