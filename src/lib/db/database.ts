import type { SQLiteDatabase } from 'expo-sqlite';

/** A value SQLite can store, as bound into a query. */
export type SqlValue = string | number | null;

/**
 * The small database API repositories use. The app runs it on expo-sqlite;
 * tests run the same SQL on Node's built-in SQLite (jest/sqlite-node.ts).
 */
export interface Db {
  run(sql: string, params?: readonly SqlValue[]): Promise<void>;
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  get<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  /**
   * Runs `work` atomically: everything commits together or nothing does.
   * Writes are serialized, so two transactions never interleave.
   */
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

/** Runs async jobs one at a time, in order. */
export function createSerialQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const result = tail.then(job, job);
    tail = result.catch(() => undefined);
    return result;
  };
}

/** The app's Db on a real expo-sqlite connection. */
export function expoDb(db: SQLiteDatabase): Db {
  const serial = createSerialQueue();
  const params = (values?: readonly SqlValue[]) => (values ?? []) as SqlValue[];

  // Inside a transaction, statements run directly (they're already serialized).
  const direct: Db = {
    run: async (sql, values) => {
      await db.runAsync(sql, params(values));
    },
    all: (sql, values) => db.getAllAsync(sql, params(values)),
    get: (sql, values) => db.getFirstAsync(sql, params(values)),
    transaction: (work) => work(direct),
  };

  return {
    run: (sql, values) => serial(() => direct.run(sql, values)),
    all: direct.all,
    get: direct.get,
    transaction: (work) =>
      serial(async () => {
        let result!: Awaited<ReturnType<typeof work>>;
        await db.withTransactionAsync(async () => {
          result = await work(direct);
        });
        return result;
      }),
  };
}
