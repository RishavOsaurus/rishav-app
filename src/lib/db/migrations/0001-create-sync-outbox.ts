import type { Migration } from '../migrate';

/**
 * Migration 1: the sync outbox (PRD §12, §13). Every local change will later
 * be queued here and pushed to Supabase. Unused until the sync engine exists.
 *
 * Down (manual, if ever needed): DROP TABLE sync_outbox;
 */
export const createSyncOutbox: Migration = {
  version: 1,
  name: 'create sync_outbox',
  sql: `
    CREATE TABLE sync_outbox (
      id          TEXT    PRIMARY KEY NOT NULL,                -- UUID
      entity      TEXT    NOT NULL,                            -- table name, e.g. 'tasks'
      entity_id   TEXT    NOT NULL,                            -- UUID of the changed row
      op          TEXT    NOT NULL CHECK (op IN ('insert', 'update', 'delete')),
      payload     TEXT    NOT NULL,                            -- JSON of the change
      created_at  TEXT    NOT NULL,                            -- UTC ISO 8601
      attempts    INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
      last_error  TEXT                                         -- NULL until a push fails
    ) STRICT;

    -- The sync engine pushes oldest first.
    CREATE INDEX sync_outbox_created_at ON sync_outbox (created_at);
  `,
};
