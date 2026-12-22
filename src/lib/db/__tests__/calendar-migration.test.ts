import { runMigrations } from '@/lib/db/migrate';
import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../jest/sqlite-node';

describe('migration 5: calendar columns', () => {
  it('keeps every 2c row as AD, then accepts BS dates up to day 32', async () => {
    const db = await createTestDb(migrations.slice(0, 4));
    await db.run(
      "INSERT INTO people (id, name, created_at, updated_at) VALUES ('p1', 'Asha', 't', 't')",
    );
    await db.run(
      `INSERT INTO important_dates (id, person_id, kind, month, day, year, created_at, updated_at)
       VALUES ('d1', 'p1', 'birthday', 3, 14, 1990, 't', 't')`,
    );
    await db.run(
      `INSERT INTO goals (id, title, timeframe, period, created_at, updated_at)
       VALUES ('g1', 'Read', 'month', '2026-12', 't', 't')`,
    );

    const raw = db.raw;
    await runMigrations(
      {
        getUserVersion: async () =>
          (raw.prepare('PRAGMA user_version').get() as { user_version: number }).user_version,
        setUserVersion: async (v) => raw.exec(`PRAGMA user_version = ${Number(v)}`),
        exec: async (sql) => raw.exec(sql),
        transaction: async (work) => {
          raw.exec('BEGIN');
          await work();
          raw.exec('COMMIT');
        },
      },
      migrations,
    );

    expect(await db.all('SELECT id, calendar, month, day, year FROM important_dates')).toEqual([
      { id: 'd1', calendar: 'ad', month: 3, day: 14, year: 1990 },
    ]);
    expect(await db.get('SELECT calendar FROM goals')).toEqual({ calendar: 'ad' });

    await db.run(
      `INSERT INTO important_dates (id, person_id, kind, calendar, month, day, created_at, updated_at)
       VALUES ('d2', 'p1', 'custom', 'bs', 3, 32, 't', 't')`,
    );
    await expect(
      db.run(
        `INSERT INTO important_dates (id, person_id, kind, month, day, created_at, updated_at)
         VALUES ('d3', 'p1', 'birthday', 1, 1, 't', 't')`,
      ),
    ).rejects.toThrow(/UNIQUE/);
    await expect(
      db.run(
        `INSERT INTO important_dates (id, person_id, kind, calendar, month, day, created_at, updated_at)
         VALUES ('d4', 'p1', 'custom', 'xx', 1, 1, 't', 't')`,
      ),
    ).rejects.toThrow(/CHECK/);
  });
});
