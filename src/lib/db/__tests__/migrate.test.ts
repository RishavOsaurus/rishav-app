import {
  assertValidMigrations,
  runMigrations,
  type Migration,
  type MigrationExecutor,
} from '../migrate';

/** An in-memory stand-in for SQLite that records what ran and supports rollback. */
function fakeDatabase(startVersion = 0, failOn?: string) {
  const state = { version: startVersion, executed: [] as string[] };
  let staged: { version: number; executed: string[] } | null = null;
  const target = () => staged ?? state;

  const executor: MigrationExecutor = {
    getUserVersion: async () => state.version,
    setUserVersion: async (v) => {
      target().version = v;
    },
    exec: async (sql) => {
      if (failOn && sql.includes(failOn)) throw new Error(`boom: ${failOn}`);
      target().executed.push(sql);
    },
    transaction: async (work) => {
      staged = { version: state.version, executed: [...state.executed] };
      try {
        await work();
        Object.assign(state, staged);
      } finally {
        staged = null;
      }
    },
  };
  return { executor, state };
}

const m = (version: number, sql = `SQL ${version}`): Migration => ({
  version,
  name: `m${version}`,
  sql,
});

describe('runMigrations', () => {
  it('applies every migration to a new database, in order', async () => {
    const db = fakeDatabase(0);
    const result = await runMigrations(db.executor, [m(1), m(2), m(3)]);
    expect(db.state.executed).toEqual(['SQL 1', 'SQL 2', 'SQL 3']);
    expect(db.state.version).toBe(3);
    expect(result).toMatchObject({ from: 0, to: 3 });
    expect(result.applied.map((x) => x.version)).toEqual([1, 2, 3]);
  });

  it('is a no-op when re-run (cold start twice)', async () => {
    const db = fakeDatabase(0);
    await runMigrations(db.executor, [m(1)]);
    const second = await runMigrations(db.executor, [m(1)]);
    expect(db.state.executed).toEqual(['SQL 1']);
    expect(second).toEqual({ from: 1, to: 1, applied: [] });
  });

  it('only applies migrations newer than the stored version', async () => {
    const db = fakeDatabase(1);
    await runMigrations(db.executor, [m(1), m(2), m(3)]);
    expect(db.state.executed).toEqual(['SQL 2', 'SQL 3']);
    expect(db.state.version).toBe(3);
  });

  it('rolls back everything, including the version, if any migration fails', async () => {
    const db = fakeDatabase(0, 'SQL 2');
    await expect(runMigrations(db.executor, [m(1), m(2)])).rejects.toThrow('boom');
    expect(db.state.executed).toEqual([]);
    expect(db.state.version).toBe(0);
  });

  it('refuses a database written by a newer app', async () => {
    const db = fakeDatabase(5);
    await expect(runMigrations(db.executor, [m(1), m(2)])).rejects.toThrow(/newer than this app/);
    expect(db.state.executed).toEqual([]);
  });

  it('does nothing with an empty migration list on a new database', async () => {
    const db = fakeDatabase(0);
    expect(await runMigrations(db.executor, [])).toEqual({ from: 0, to: 0, applied: [] });
  });
});

describe('assertValidMigrations', () => {
  it('accepts 1, 2, 3', () => {
    expect(() => assertValidMigrations([m(1), m(2), m(3)])).not.toThrow();
  });

  it.each([
    ['a gap', [m(1), m(3)]],
    ['a duplicate', [m(1), m(1)]],
    ['the wrong order', [m(2), m(1)]],
    ['not starting at 1', [m(0)]],
  ])('rejects %s', (_label, list) => {
    expect(() => assertValidMigrations(list)).toThrow(/Versions must be 1, 2, 3/);
  });
});
