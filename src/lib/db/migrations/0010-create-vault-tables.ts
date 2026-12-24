import type { Migration } from '../migrate';

/**
 * Migration 10: notes, journal, memories and bookmarks (Phase 5, PRD §9).
 *
 * Same columns as the Supabase tables, minus user_id. Tags and links to other rows are JSON lists of text or ids.
 *
 * Down (manual, if ever needed; deletes these tables and their data):
 *   DROP TABLE bookmarks; DROP TABLE memories; DROP TABLE journal_entries; DROP TABLE notes; DROP TABLE collections;
 */
export const createVaultTables: Migration = {
  version: 10,
  name: 'create vault tables',
  sql: `
    CREATE TABLE collections (
      id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('notes', 'bookmarks')),
      name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE TABLE notes (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL CHECK (length(title) <= 200),
      body TEXT NOT NULL CHECK (length(body) <= 100000),
      collection_id TEXT REFERENCES collections (id),
      tags TEXT CHECK (tags IS NULL OR length(tags) <= 2000),
      note_ids TEXT CHECK (note_ids IS NULL OR length(note_ids) <= 8000),
      favourite INTEGER NOT NULL DEFAULT 0 CHECK (favourite IN (0, 1)),
      pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
      archived_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE INDEX notes_by_collection_id ON notes (collection_id) WHERE deleted_at IS NULL;
    CREATE TABLE journal_entries (
      id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL DEFAULT 'day' CHECK (kind IN ('day', 'custom', 'month', 'year')),
      calendar TEXT NOT NULL DEFAULT 'ad' CHECK (calendar IN ('ad', 'bs')),
      day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      title TEXT CHECK (title IS NULL OR length(title) <= 200),
      body TEXT NOT NULL CHECK (length(body) <= 100000),
      mood INTEGER CHECK (mood IS NULL OR mood BETWEEN 1 AND 5),
      tags TEXT CHECK (tags IS NULL OR length(tags) <= 2000),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE INDEX journal_entries_by_day ON journal_entries (day) WHERE deleted_at IS NULL;
    CREATE TABLE memories (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
      description TEXT CHECK (description IS NULL OR length(description) <= 20000),
      day TEXT NOT NULL CHECK (day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      location TEXT CHECK (location IS NULL OR length(location) <= 200),
      person_ids TEXT CHECK (person_ids IS NULL OR length(person_ids) <= 8000),
      document_ids TEXT CHECK (document_ids IS NULL OR length(document_ids) <= 8000),
      note_ids TEXT CHECK (note_ids IS NULL OR length(note_ids) <= 8000),
      tags TEXT CHECK (tags IS NULL OR length(tags) <= 2000),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE INDEX memories_by_day ON memories (day) WHERE deleted_at IS NULL;
    CREATE TABLE bookmarks (
      id TEXT PRIMARY KEY NOT NULL,
      url TEXT NOT NULL CHECK (length(url) BETWEEN 1 AND 2000),
      title TEXT CHECK (title IS NULL OR length(title) <= 300),
      description TEXT CHECK (description IS NULL OR length(description) <= 2000),
      collection_id TEXT REFERENCES collections (id),
      tags TEXT CHECK (tags IS NULL OR length(tags) <= 2000),
      notes TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE INDEX bookmarks_by_collection_id ON bookmarks (collection_id) WHERE deleted_at IS NULL;
  `,
};
