import type { Migration } from '../migrate';

/**
 * Migration 8: documents, their folders and versions (Phase 4, PRD §8).
 *
 * Same columns as the Supabase tables, minus user_id. The files themselves are only in the private Supabase bucket; these rows say
 * what each one is and where it's stored.
 *
 * Down (manual, if ever needed; deletes these tables and their data):
 *   DROP TABLE document_versions; DROP TABLE documents; DROP TABLE document_folders;
 */
export const createDocumentTables: Migration = {
  version: 8,
  name: 'create document tables',
  sql: `
    CREATE TABLE document_folders (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
      parent_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE TABLE documents (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
      description TEXT CHECK (description IS NULL OR length(description) <= 2000),
      category TEXT NOT NULL DEFAULT 'misc' CHECK (category IN ('identity', 'academic', 'employment', 'financial', 'legal', 'medical', 'projects', 'misc')),
      folder_id TEXT REFERENCES document_folders (id),
      issue_day TEXT CHECK (issue_day IS NULL OR issue_day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      expiry_day TEXT CHECK (expiry_day IS NULL OR expiry_day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      institution TEXT CHECK (institution IS NULL OR length(institution) <= 100),
      qualification TEXT CHECK (qualification IS NULL OR length(qualification) <= 100),
      semester TEXT CHECK (semester IS NULL OR length(semester) <= 60),
      examination TEXT CHECK (examination IS NULL OR length(examination) <= 100),
      result_day TEXT CHECK (result_day IS NULL OR result_day GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      tags TEXT CHECK (tags IS NULL OR length(tags) <= 2000),
      notes TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
      favourite INTEGER NOT NULL DEFAULT 0 CHECK (favourite IN (0, 1)),
      remind INTEGER NOT NULL DEFAULT 0 CHECK (remind IN (0, 1)),
      remind_before INTEGER NOT NULL DEFAULT 30 CHECK (remind_before BETWEEN 0 AND 365),
      alert_style TEXT NOT NULL DEFAULT 'notification' CHECK (alert_style IN ('notification', 'alarm')),
      remind_time TEXT NOT NULL DEFAULT '09:00'
 CHECK (remind_time GLOB '[0-2][0-9]:[0-5][0-9]' AND remind_time < '24:00'),
      archived_at TEXT,
      trashed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE INDEX documents_by_folder_id ON documents (folder_id) WHERE deleted_at IS NULL;
    CREATE TABLE document_versions (
      id TEXT PRIMARY KEY NOT NULL,
      document_id TEXT NOT NULL REFERENCES documents (id),
      version INTEGER NOT NULL CHECK (version BETWEEN 1 AND 10000),
      storage_path TEXT NOT NULL CHECK (length(storage_path) BETWEEN 1 AND 300),
      file_name TEXT NOT NULL CHECK (length(file_name) BETWEEN 1 AND 255),
      file_type TEXT NOT NULL CHECK (length(file_type) BETWEEN 1 AND 100),
      file_size INTEGER NOT NULL CHECK (file_size BETWEEN 1 AND 52428800),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    ) STRICT;
    CREATE INDEX document_versions_by_document_id ON document_versions (document_id) WHERE deleted_at IS NULL;
  `,
};
