import type { Db } from '@/lib/db/database';
import { changeRow, deleteRow, insertRow } from '@/lib/db/rows';
import { dueReminders } from '@/lib/notifications/due-reminders';
import type { DesiredReminder } from '@/lib/notifications/reconcile';
import { nowIso } from '@/lib/time';

import type { DocumentData } from '../domain/schema';
import type { DocumentRow, FolderRow, VersionRow } from '../domain/types';

/** A document with its newest file. */
export type DocumentItem = DocumentRow &
  Pick<VersionRow, 'version' | 'storage_path' | 'file_name' | 'file_type' | 'file_size'> & {
    folder_name: string | null;
  };

const SELECT = `
  SELECT d.*, v.version, v.storage_path, v.file_name, v.file_type, v.file_size,
    f.name AS folder_name
  FROM documents d
    JOIN document_versions v ON v.document_id = d.id AND v.deleted_at IS NULL
      AND v.version = (SELECT max(n.version) FROM document_versions n
                       WHERE n.document_id = d.id AND n.deleted_at IS NULL)
    LEFT JOIN document_folders f ON f.id = d.folder_id AND f.deleted_at IS NULL
  WHERE d.deleted_at IS NULL`;

/** Everything not in the trash, archived ones too; favourites first, then by name. */
export const listDocuments = (db: Db): Promise<DocumentItem[]> =>
  db.all<DocumentItem>(
    `${SELECT} AND d.trashed_at IS NULL
     ORDER BY d.favourite DESC, d.name COLLATE NOCASE, d.created_at, d.id`,
  );
export const listTrash = (db: Db): Promise<DocumentItem[]> =>
  db.all<DocumentItem>(`${SELECT} AND d.trashed_at IS NOT NULL ORDER BY d.trashed_at DESC, d.id`);
export const getDocument = (db: Db, id: string): Promise<DocumentItem | null> =>
  db.get<DocumentItem>(`${SELECT} AND d.id = ?`, [id]);
/** The newest first. */
export const listVersions = (db: Db, documentId: string): Promise<VersionRow[]> =>
  db.all<VersionRow>(
    `SELECT * FROM document_versions WHERE document_id = ? AND deleted_at IS NULL
     ORDER BY version DESC, id`,
    [documentId],
  );

export const updateDocument = (db: Db, id: string, data: DocumentData, now = new Date()) =>
  db.transaction((tx) => changeRow<DocumentRow>(tx, 'documents', id, data, now));

type Mark = { favourite?: boolean; archived?: boolean; trashed?: boolean };
export const markDocument = (db: Db, id: string, mark: Mark, now = new Date()) =>
  db.transaction((tx) => {
    const at = (on: boolean) => (on ? nowIso(now) : null);
    return changeRow<DocumentRow>(
      tx,
      'documents',
      id,
      {
        ...(mark.favourite === undefined ? {} : { favourite: mark.favourite ? 1 : 0 }),
        ...(mark.archived === undefined ? {} : { archived_at: at(mark.archived) }),
        ...(mark.trashed === undefined ? {} : { trashed_at: at(mark.trashed) }),
      },
      now,
    );
  });

/** Deletes one of several files; the newest left becomes the current one. Returns its path. */
export const deleteVersion = (db: Db, version: VersionRow, now = new Date()) =>
  db.transaction(async (tx) => {
    const all = await listVersions(tx, version.document_id);
    // The last file stays: a document without one can't be opened.
    if (all.length < 2 || !all.some((v) => v.id === version.id)) return null;
    await deleteRow(tx, 'document_versions', version.id, now);
    return version.storage_path;
  });

/** Deletes the records for good and unlinks them from money. Returns the files to remove. */
export const deleteDocuments = (db: Db, ids: readonly string[], now = new Date()) =>
  db.transaction(async (tx) => {
    const paths: string[] = [];
    for (const id of ids) {
      paths.push(...(await listVersions(tx, id)).map((v) => v.storage_path));
      const linked = await tx.all<{ id: string }>(
        'SELECT id FROM transactions WHERE document_id = ? AND deleted_at IS NULL',
        [id],
      );
      for (const t of linked) await changeRow(tx, 'transactions', t.id, { document_id: null }, now);
      await deleteRow(tx, 'documents', id, now, [
        { table: 'document_versions', column: 'document_id' },
      ]);
    }
    return paths;
  });

export const listFolders = (db: Db): Promise<FolderRow[]> =>
  db.all<FolderRow>(
    'SELECT * FROM document_folders WHERE deleted_at IS NULL ORDER BY name COLLATE NOCASE, id',
  );
export const createFolder = (
  db: Db,
  data: { name: string; parent_id: string | null },
  now = new Date(),
) => db.transaction((tx) => insertRow<FolderRow>(tx, 'document_folders', data, now));
export const renameFolder = (db: Db, id: string, name: string, now = new Date()) =>
  db.transaction((tx) => changeRow<FolderRow>(tx, 'document_folders', id, { name }, now));

/** What's inside moves up a level; nothing is lost with the folder. */
export const deleteFolder = (db: Db, id: string, now = new Date()) =>
  db.transaction(async (tx) => {
    const folder = (await listFolders(tx)).find((f) => f.id === id);
    if (!folder) return;
    const up = folder.parent_id;
    const inside = (table: 'documents' | 'document_folders', column: string) =>
      tx.all<{ id: string }>(`SELECT id FROM ${table} WHERE ${column} = ? AND deleted_at IS NULL`, [
        id,
      ]);
    for (const d of await inside('documents', 'folder_id')) {
      await changeRow<DocumentRow>(tx, 'documents', d.id, { folder_id: up }, now);
    }
    for (const f of await inside('document_folders', 'parent_id')) {
      await changeRow<FolderRow>(tx, 'document_folders', f.id, { parent_id: up }, now);
    }
    await deleteRow(tx, 'document_folders', id, now);
  });

/** Before a document expires. Archived and trashed ones stay quiet. */
export async function listDocumentReminders(db: Db, now: Date): Promise<DesiredReminder[]> {
  return (await listDocuments(db)).flatMap((d) =>
    d.expiry_day === null || d.archived_at !== null
      ? []
      : dueReminders(
          {
            ...d,
            page: { on: 'document', id: d.id },
            title: d.name,
            day: d.expiry_day,
            verb: 'Expires',
          },
          now,
        ),
  );
}
