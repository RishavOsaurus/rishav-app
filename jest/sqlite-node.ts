/* eslint-disable @typescript-eslint/no-require-imports */
import type { Db, SqlValue } from '@/lib/db/database';
import { createSerialQueue } from '@/lib/db/database';
import { runMigrations, type Migration } from '@/lib/db/migrate';

type Statement = {
  run(...p: SqlValue[]): unknown;
  all(...p: SqlValue[]): unknown[];
  get(...p: SqlValue[]): unknown;
};
type DatabaseSync = { exec(sql: string): void; prepare(sql: string): Statement; close(): void };

/**
 * A real SQLite database for tests, on Node's built-in `node:sqlite`, with the
 * same Db API and the app's migrations applied. Each call is a fresh,
 * in-memory database.
 */
export async function createTestDb(
  migrations: readonly Migration[],
): Promise<Db & { raw: DatabaseSync }> {
  const { DatabaseSync } = require('node:sqlite') as {
    DatabaseSync: new (path: string) => DatabaseSync;
  };
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');

  await runMigrations(
    {
      getUserVersion: async () =>
        (raw.prepare('PRAGMA user_version').get() as { user_version: number }).user_version,
      setUserVersion: async (v) => raw.exec(`PRAGMA user_version = ${Number(v)}`),
      exec: async (sql) => raw.exec(sql),
      transaction: async (work) => {
        raw.exec('BEGIN');
        try {
          await work();
          raw.exec('COMMIT');
        } catch (error) {
          raw.exec('ROLLBACK');
          throw error;
        }
      },
    },
    migrations,
  );

  // node:sqlite returns rows with a null prototype; copy them into plain objects.
  const plain = <T>(row: unknown) => (row ? ({ ...(row as object) } as T) : null);
  const serial = createSerialQueue();
  const direct: Db = {
    run: async (sql, p = []) => {
      raw.prepare(sql).run(...p);
    },
    all: async <T>(sql: string, p: readonly SqlValue[] = []) =>
      raw
        .prepare(sql)
        .all(...p)
        .map((r) => plain<T>(r) as T),
    get: async <T>(sql: string, p: readonly SqlValue[] = []) =>
      plain<T>(raw.prepare(sql).get(...p)),
    transaction: (work) => work(direct),
  };

  return {
    raw,
    run: (sql, p) => serial(() => direct.run(sql, p)),
    all: direct.all,
    get: direct.get,
    transaction: (work) =>
      serial(async () => {
        raw.exec('BEGIN');
        try {
          const result = await work(direct);
          raw.exec('COMMIT');
          return result;
        } catch (error) {
          raw.exec('ROLLBACK');
          throw error;
        }
      }),
  };
}
