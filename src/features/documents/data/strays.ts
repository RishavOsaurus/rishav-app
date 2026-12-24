import Storage from 'expo-sqlite/kv-store';

import type { Db } from '@/lib/db/database';
import { readList } from '@/lib/tags';

import type { Bucket } from './bucket';

/**
 * Files that may be in the bucket without a record: noted before an upload
 * starts, and when a document is deleted for good. If the app closes or the
 * connection drops halfway, the next clean-up removes them. A file that has a
 * record by then is kept.
 */
const KEY = 'documents-stray-files';
const uploading = new Set<string>();

const read = () => readList(Storage.getItemSync(KEY));
let queue: Promise<unknown> = Promise.resolve();
/** One change at a time, so two uploads can't lose each other's note. */
const change = (edit: (paths: string[]) => string[]) => {
  const next = queue.then(() => Storage.setItemAsync(KEY, JSON.stringify(edit(read()))));
  queue = next.catch(() => {});
  return next;
};

export const noteStrays = (paths: readonly string[]) =>
  change((old) => [...new Set([...old, ...paths])]);
const forget = (paths: readonly string[]) => change((old) => old.filter((p) => !paths.includes(p)));

export async function startUpload(path: string): Promise<void> {
  uploading.add(path);
  await noteStrays([path]);
}
export const endUpload = (path: string): void => void uploading.delete(path);

/** Removes noted files that have no record. Tried again next time if there's no connection. */
export async function cleanUpStrays(db: Db, bucket: Bucket): Promise<number> {
  const noted = read().filter((p) => !uploading.has(p));
  if (noted.length === 0) return 0;
  const stray: string[] = [];
  for (const path of noted) {
    const row = await db.get(
      'SELECT 1 AS x FROM document_versions WHERE storage_path = ? AND deleted_at IS NULL',
      [path],
    );
    if (!row) stray.push(path);
  }
  await bucket.remove(stray);
  await forget(noted);
  return stray.length;
}
