import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import type { ReactNode } from 'react';

import { setAppDb } from './app-db';
import { expoDb } from './database';
import { runMigrations } from './migrate';
import { migrations } from './migrations';
import { sqliteExecutor } from './sqlite-executor';

export const DATABASE_NAME = 'rishav.db';

/**
 * Opens the local database and brings its schema up to date before any screen
 * renders. Defined at module level so the provider never reopens the database.
 * A failure is rethrown and shown by the root ErrorBoundary.
 */
async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  // Connection settings: outside the migration transaction, on every open.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const result = await runMigrations(sqliteExecutor(db), migrations);
  setAppDb(expoDb(db));
  if (__DEV__) {
    console.log(
      result.applied.length > 0
        ? `[db] migrated ${result.from} → ${result.to}: ${result.applied.map((m) => m.name).join(', ')}`
        : `[db] up to date at version ${result.to}`,
    );
  }
}

export function DatabaseProvider({ children }: { children: ReactNode }) {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
      {children}
    </SQLiteProvider>
  );
}
