import type { SQLiteDatabase } from 'expo-sqlite';

import type { MigrationExecutor } from './migrate';

/** Connects the migration runner to a real expo-sqlite database. */
export function sqliteExecutor(db: SQLiteDatabase): MigrationExecutor {
  return {
    async getUserVersion() {
      const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      if (!row) throw new Error('Could not read the database schema version.');
      return row.user_version;
    },
    async setUserVersion(version) {
      // PRAGMA values can't be bound as parameters, so only a whole number is allowed through.
      if (!Number.isInteger(version) || version < 0) {
        throw new Error(`Invalid schema version: ${version}`);
      }
      await db.execAsync(`PRAGMA user_version = ${version}`);
    },
    exec: (sql) => db.execAsync(sql),
    transaction: (work) => db.withTransactionAsync(work),
  };
}
