import type { Migration } from '../migrate';

/**
 * Migration 2: the Plan module's tables (Phase 2a, PRD §6.1, §6.2, §6.6, §12).
 *
 * Same columns as the Supabase tables, minus user_id. Every row has a UUID id,
 * UTC timestamps and a soft-delete column, so deletions can be backed up too.
 * Due dates are local calendar dates (YYYY-MM-DD) and due times local HH:mm;
 * reminder times are UTC instants.
 *
 * Down (manual, if ever needed; deletes these tables and their data):
 *   DROP TABLE task_reminders; DROP TABLE subtasks; DROP TABLE tasks; DROP TABLE projects;
 */
export const createPlanTables: Migration = {
  version: 2,
  name: 'create plan tables',
  sql: `
    CREATE TABLE projects (
      id           TEXT PRIMARY KEY NOT NULL,
      name         TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
      description  TEXT CHECK (description IS NULL OR length(description) <= 2000),
      start_date   TEXT,
      target_date  TEXT,
      status       TEXT NOT NULL DEFAULT 'active'
                   CHECK (status IN ('active', 'on_hold', 'done', 'archived')),
      created_at   TEXT NOT NULL,
      updated_at   TEXT NOT NULL,
      deleted_at   TEXT
    ) STRICT;

    CREATE TABLE tasks (
      id            TEXT PRIMARY KEY NOT NULL,
      project_id    TEXT REFERENCES projects (id),
      title         TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
      description   TEXT CHECK (description IS NULL OR length(description) <= 5000),
      due_date      TEXT,
      due_time      TEXT CHECK (due_time IS NULL OR due_date IS NOT NULL),
      priority      INTEGER NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 3),
      recurrence    TEXT CHECK (recurrence IS NULL OR due_date IS NOT NULL),
      completed_at  TEXT,
      position      REAL NOT NULL DEFAULT 0,
      created_at    TEXT NOT NULL,
      updated_at    TEXT NOT NULL,
      deleted_at    TEXT
    ) STRICT;

    -- Today/Upcoming read open tasks by due date; projects list their tasks.
    CREATE INDEX tasks_open_by_due ON tasks (due_date, due_time)
      WHERE deleted_at IS NULL AND completed_at IS NULL;
    CREATE INDEX tasks_by_project ON tasks (project_id) WHERE deleted_at IS NULL;
    CREATE INDEX tasks_by_completed ON tasks (completed_at) WHERE deleted_at IS NULL;

    CREATE TABLE subtasks (
      id          TEXT PRIMARY KEY NOT NULL,
      task_id     TEXT NOT NULL REFERENCES tasks (id),
      title       TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
      done        INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
      position    REAL NOT NULL DEFAULT 0,
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL,
      deleted_at  TEXT
    ) STRICT;
    CREATE INDEX subtasks_by_task ON subtasks (task_id) WHERE deleted_at IS NULL;

    CREATE TABLE task_reminders (
      id          TEXT PRIMARY KEY NOT NULL,
      task_id     TEXT NOT NULL REFERENCES tasks (id),
      fire_at     TEXT NOT NULL,
      created_at  TEXT NOT NULL,
      updated_at  TEXT NOT NULL,
      deleted_at  TEXT
    ) STRICT;
    CREATE INDEX task_reminders_by_task ON task_reminders (task_id) WHERE deleted_at IS NULL;
    CREATE INDEX task_reminders_by_fire_at ON task_reminders (fire_at) WHERE deleted_at IS NULL;
  `,
};
