/**
 * Versioned schema migrations for the local SQLite database.
 *
 * The database's `PRAGMA user_version` records the last applied migration.
 * Pending migrations run in one transaction together with the version bump,
 * so a failure rolls everything back and a re-run is a no-op.
 */

export type Migration = {
  /** 1, 2, 3, ... in order, never reused or renumbered. */
  version: number;
  /** Short description for logs, e.g. "create sync_outbox". */
  name: string;
  /** Trusted, static SQL. Never built from user input. */
  sql: string;
};

/** The few database operations the runner needs; real SQLite or a test fake. */
export interface MigrationExecutor {
  getUserVersion(): Promise<number>;
  setUserVersion(version: number): Promise<void>;
  exec(sql: string): Promise<void>;
  /** Runs `work` in a transaction: commit on success, roll back if it throws. */
  transaction(work: () => Promise<void>): Promise<void>;
}

export type MigrationResult = { from: number; to: number; applied: Migration[] };

/** Throws if versions aren't exactly 1, 2, 3, ... in order. */
export function assertValidMigrations(migrations: readonly Migration[]): void {
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new Error(
        `Migration "${migration.name}" has version ${migration.version}; expected ${index + 1}. ` +
          'Versions must be 1, 2, 3, ... in order.',
      );
    }
  });
}

export async function runMigrations(
  executor: MigrationExecutor,
  migrations: readonly Migration[],
): Promise<MigrationResult> {
  assertValidMigrations(migrations);
  const latest = migrations.length;
  const from = await executor.getUserVersion();

  if (from > latest) {
    // A newer app wrote this database. Refuse rather than risk damaging data.
    throw new Error(
      `The local database is at version ${from}, newer than this app supports (${latest}). Update the app.`,
    );
  }

  const pending = migrations.slice(from);
  if (pending.length === 0) return { from, to: from, applied: [] };

  await executor.transaction(async () => {
    for (const migration of pending) {
      await executor.exec(migration.sql);
    }
    await executor.setUserVersion(latest);
  });

  return { from, to: latest, applied: pending };
}
