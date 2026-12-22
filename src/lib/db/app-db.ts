import type { Db } from './database';

/**
 * The app's open database, for code that runs outside React (backup,
 * notification actions). Set once the database is open and migrated.
 */
let current: Db | null = null;
let resolveReady: (db: Db) => void = () => {};
let ready = new Promise<Db>((resolve) => (resolveReady = resolve));

export function setAppDb(db: Db | null): void {
  current = db;
  if (db) resolveReady(db);
  else ready = new Promise<Db>((resolve) => (resolveReady = resolve));
}

/** The open database. Throws if called before it's ready. */
export function getAppDb(): Db {
  if (!current) throw new Error('The local database is not open yet.');
  return current;
}

/** Resolves as soon as the database is open and migrated. */
export const whenAppDbReady = (): Promise<Db> => ready;
