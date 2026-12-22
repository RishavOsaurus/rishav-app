import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { habitInputSchema } from '../../domain/schema';
import { allLogs, logsOf, setCount, stepCount, toggleDay } from '../habit-logs-repo';
import {
  createHabit,
  deleteHabit,
  getHabit,
  isPausedNow,
  listHabits,
  pauseHabit,
  resumeHabit,
  rulesOf,
  setHabitArchived,
  updateHabit,
} from '../habits-repo';

const outbox = (db: Awaited<ReturnType<typeof createTestDb>>, entity: string) =>
  db.all<{ op: string }>('SELECT op FROM sync_outbox WHERE entity = ?', [entity]);

async function setup() {
  const db = await createTestDb(migrations);
  const habit = await createHabit(
    db,
    habitInputSchema.parse({
      name: 'Water',
      target: 8,
      unit: 'glasses',
      schedule: { kind: 'weekdays', days: [1, 3] },
    }),
    new Date('2026-12-10T08:00:00Z'),
  );
  return { db, habit };
}

describe('habits', () => {
  it('saves a habit and queues it for backup', async () => {
    const { db, habit } = await setup();
    expect(await listHabits(db)).toHaveLength(1);
    expect(rulesOf(habit)).toEqual({
      schedule: { kind: 'weekdays', days: [1, 3] },
      pauses: [],
      target: 8,
      start: '2026-12-10',
    });
    await updateHabit(
      db,
      habit.id,
      habitInputSchema.parse({ name: 'Drink water', target: 6, unit: 'glasses' }),
    );
    expect(await getHabit(db, habit.id)).toMatchObject({
      name: 'Drink water',
      target: 6,
      schedule: '{"kind":"daily"}',
    });
    expect((await outbox(db, 'habits')).map((e) => e.op)).toEqual(['insert', 'update']);
  });

  it('pauses and resumes, recording the paused days', async () => {
    const { db, habit } = await setup();
    await pauseHabit(db, habit.id, '2026-12-11');
    await pauseHabit(db, habit.id, '2026-12-12'); // already paused: no second range
    expect(isPausedNow((await getHabit(db, habit.id))!)).toBe(true);
    await resumeHabit(db, habit.id, '2026-12-14');
    const resumed = (await getHabit(db, habit.id))!;
    expect(isPausedNow(resumed)).toBe(false);
    expect(rulesOf(resumed).pauses).toEqual([{ from: '2026-12-11', to: '2026-12-14' }]);

    await pauseHabit(db, habit.id, '2026-12-16');
    await resumeHabit(db, habit.id, '2026-12-16'); // same day: leaves no trace
    expect(rulesOf((await getHabit(db, habit.id))!).pauses).toHaveLength(1);
  });

  it('archives and unarchives', async () => {
    const { db, habit } = await setup();
    await setHabitArchived(db, habit.id, true, new Date('2026-12-16T10:00:00Z'));
    expect((await getHabit(db, habit.id))?.archived_at).toBe('2026-12-16T10:00:00.000Z');
    await setHabitArchived(db, habit.id, false);
    expect((await getHabit(db, habit.id))?.archived_at).toBeNull();
  });

  it('deleting a habit takes its logs with it', async () => {
    const { db, habit } = await setup();
    await setCount(db, habit.id, '2026-12-16', 3, '2026-12-16');
    await deleteHabit(db, habit.id);
    expect(await listHabits(db)).toEqual([]);
    expect(await allLogs(db)).toEqual(new Map());
    expect((await outbox(db, 'habit_logs')).map((e) => e.op)).toEqual(['insert', 'delete']);
  });
});

describe('habit logs', () => {
  it('keeps one row per day, and never goes below 0', async () => {
    const { db, habit } = await setup();
    await stepCount(db, habit.id, '2026-12-16', 1, '2026-12-16');
    await stepCount(db, habit.id, '2026-12-16', 1, '2026-12-16');
    expect(await logsOf(db, habit.id)).toEqual(new Map([['2026-12-16', 2]]));
    await stepCount(db, habit.id, '2026-12-16', -5, '2026-12-16');
    expect(await logsOf(db, habit.id)).toEqual(new Map());
    expect(await db.all('SELECT count FROM habit_logs')).toEqual([{ count: 0 }]);
  });

  it('ticks a day to its target and un-ticks it', async () => {
    const { db, habit } = await setup();
    await toggleDay(db, habit, '2026-12-15', '2026-12-16');
    expect((await logsOf(db, habit.id)).get('2026-12-15')).toBe(8);
    await toggleDay(db, habit, '2026-12-15', '2026-12-16');
    expect((await logsOf(db, habit.id)).get('2026-12-15')).toBeUndefined();
  });

  it('only allows today and the last 7 days', async () => {
    const { db, habit } = await setup();
    await expect(setCount(db, habit.id, '2026-12-17', 1, '2026-12-16')).rejects.toThrow(
      'last 7 days',
    );
    await expect(setCount(db, habit.id, '2026-12-08', 1, '2026-12-16')).rejects.toThrow(
      'last 7 days',
    );
    await expect(setCount(db, habit.id, '2026-12-09', 1, '2026-12-16')).resolves.toMatchObject({
      count: 1,
    });
  });

  it('lists every habit’s days', async () => {
    const { db, habit } = await setup();
    const other = await createHabit(db, habitInputSchema.parse({ name: 'Read' }));
    await setCount(db, habit.id, '2026-12-16', 8, '2026-12-16');
    await toggleDay(db, other, '2026-12-15', '2026-12-16');
    const logs = await allLogs(db);
    expect(logs.get(habit.id)).toEqual(new Map([['2026-12-16', 8]]));
    expect(logs.get(other.id)).toEqual(new Map([['2026-12-15', 1]]));
  });
});
