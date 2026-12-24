import { OwnerError } from '@/lib/confirm';
import type { Db } from '@/lib/db/database';
import { insertRow } from '@/lib/db/rows';
import { newId } from '@/lib/ids';

import { whyNot } from '../domain/files';
import type { DocumentData } from '../domain/schema';
import type { DocumentRow, VersionRow } from '../domain/types';
import type { Bucket } from './bucket';
import { deleteDocuments, deleteVersion, listVersions } from './documents-repo';
import { cleanUpStrays, endUpload, noteStrays, startUpload } from './strays';

export type PickedFile = {
  name: string;
  type: string;
  size: number;
  read: () => Promise<ArrayBuffer>;
};
type Where = { db: Db; bucket: Bucket; userId: string };

/**
 * Sends the file, then saves its record with `save`. If either fails, the
 * file is removed (now, or at the next clean-up), so there's never a record
 * without a file or a file nobody can find.
 */
async function sendFile<T>(
  { db, bucket, userId }: Where,
  documentId: string,
  file: PickedFile,
  save: (path: string) => Promise<T>,
): Promise<T> {
  const problem = whyNot(file);
  if (problem) throw new OwnerError(problem);
  const path = `${userId}/${documentId}/${newId()}`;
  await startUpload(path);
  try {
    const bytes = await file.read();
    try {
      await bucket.upload(path, bytes, file.type);
    } catch {
      throw new OwnerError('The file wasn’t uploaded. Check your connection and try again.');
    }
    return await save(path);
  } finally {
    endUpload(path);
    // Saved: only drops the note. Failed: removes the file too.
    await cleanUpStrays(db, bucket).catch(() => {});
  }
}

const versionOf = (file: PickedFile, document_id: string, version: number, path: string) => ({
  document_id,
  version,
  storage_path: path,
  file_name: file.name.slice(-255),
  file_type: file.type,
  file_size: file.size,
});

export function addDocument(
  where: Where,
  file: PickedFile,
  data: DocumentData,
  now = new Date(),
): Promise<DocumentRow> {
  const id = newId();
  return sendFile(where, id, file, (path) =>
    where.db.transaction(async (tx) => {
      const row = await insertRow<DocumentRow>(
        tx,
        'documents',
        // The same id as the file's folder.
        { ...data, id, favourite: 0, archived_at: null, trashed_at: null },
        now,
      );
      await insertRow<VersionRow>(tx, 'document_versions', versionOf(file, id, 1, path), now);
      return row;
    }),
  );
}

/** A newer file for the same document. The older ones stay. */
export const addVersion = (where: Where, documentId: string, file: PickedFile, now = new Date()) =>
  sendFile(where, documentId, file, (path) =>
    where.db.transaction(async (tx) => {
      const newest = (await listVersions(tx, documentId))[0]?.version ?? 0;
      const row = versionOf(file, documentId, newest + 1, path);
      return insertRow<VersionRow>(tx, 'document_versions', row, now);
    }),
  );

type Store = Pick<Where, 'db' | 'bucket'>;
/** The records go now; the files go now too, or when there's a connection again. */
async function removeFiles({ db, bucket }: Store, paths: readonly string[]) {
  await noteStrays(paths);
  await cleanUpStrays(db, bucket).catch(() => {});
}
export async function deleteForGood(store: Store, ids: readonly string[]): Promise<void> {
  await removeFiles(store, await deleteDocuments(store.db, ids));
}
export async function removeVersion(store: Store, version: VersionRow): Promise<void> {
  const path = await deleteVersion(store.db, version);
  if (path) await removeFiles(store, [path]);
}
