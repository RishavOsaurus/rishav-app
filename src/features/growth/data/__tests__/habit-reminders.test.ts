import { addReminder, listFutureReminders } from '@/features/plan/data/reminders-repo';
import { createTask } from '@/features/plan/data/tasks-repo';
import { taskInputSchema } from '@/features/plan/domain/schema';
import { migrations } from '@/lib/db/migrations';
import { MAX_SCHEDULED, reconcile } from '@/lib/notifications/reconcile';
import { localDateTimeToIso } from '@/lib/time';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { habitInputSchema } from '../../domain/schema';
import { setCount } from '../habit-logs-repo';
import { listHabitReminders } from '../habit-reminders';
import { createHabit, deleteHabit, pauseHabit, setHabitArchived } from '../habits-repo';

// Wednesday 16 Dec 2026, 10:00 local.
const now = new Date(2026, 11, 16, 10, 0);
const habit = (input: object) =>
  habitInputSchema.parse({ name: 'Read', reminder_time: '21:00', ...input });

describe('habit reminders', () => {
  it('schedules one per due day for the next week, at the reminder time', async () => {
    const db = await createTestDb(migrations);
    const h = await createHabit(
      db,
      habit({ schedule: { kind: 'weekdays', days: [1, 3, 5] } }),
      now,
    );
    const out = await listHabitReminders(db, now);
    // Wed 16, Fri 18, Mon 21 (Wed 23 is 7 days out, beyond the window)
    expect(out.map((r) => r.day)).toEqual(['2026-12-16', '2026-12-18', '2026-12-21']);
    expect(out[0]).toEqual({
      id: `habit-${h.id}-2026-12-16`,
      kind: 'habit',
      style: 'notification',
      task_id: h.id,
      day: '2026-12-16',
      fire_at: localDateTimeToIso('2026-12-16', '21:00'),
      title: 'Read',
      body: 'Tick it off when it’s done.',
    });
  });

  it('skips today once it is done, or once the time has passed', async () => {
    const db = await createTestDb(migrations);
    const h = await createHabit(db, habit({}), now);
    await setCount(db, h.id, '2026-12-16', 1, '2026-12-16');
    expect((await listHabitReminders(db, now))[0].day).toBe('2026-12-17');

    const db2 = await createTestDb(migrations);
    await createHabit(db2, habit({}), now);
    expect((await listHabitReminders(db2, new Date(2026, 11, 16, 21, 30)))[0].day).toBe(
      '2026-12-17',
    );
  });

  it('says the number to reach for a counted habit', async () => {
    const db = await createTestDb(migrations);
    await createHabit(db, habit({ name: 'Water', target: 8, unit: 'glasses' }), now);
    expect((await listHabitReminders(db, now))[0].body).toBe('Aim: 8 glasses today');
  });

  it('stops for paused, archived and deleted habits, and habits without a time', async () => {
    const db = await createTestDb(migrations);
    const paused = await createHabit(db, habit({ name: 'A' }), now);
    const archived = await createHabit(db, habit({ name: 'B' }), now);
    const deleted = await createHabit(db, habit({ name: 'C' }), now);
    await createHabit(db, habit({ name: 'D', reminder_time: null }), now);
    await pauseHabit(db, paused.id, '2026-12-16');
    await setHabitArchived(db, archived.id, true);
    await deleteHabit(db, deleted.id);
    expect(await listHabitReminders(db, now)).toEqual([]);
  });

  it('stops for the rest of the week once a per-week habit reaches its number', async () => {
    const db = await createTestDb(migrations);
    const h = await createHabit(db, habit({ schedule: { kind: 'per_week', times: 2 } }), now);
    await setCount(db, h.id, '2026-12-14', 1, '2026-12-16');
    await setCount(db, h.id, '2026-12-15', 1, '2026-12-16');
    // This week (to Sun 20) is met; next week starts Mon 21.
    expect((await listHabitReminders(db, now)).map((r) => r.day)).toEqual([
      '2026-12-21',
      '2026-12-22',
    ]);
  });

  it('shares the phone’s 60 slots with task reminders, nearest first', async () => {
    const db = await createTestDb(migrations);
    for (let i = 0; i < 10; i++) await createHabit(db, habit({ name: `H${i}` }), now);
    const task = await createTask(db, taskInputSchema.parse({ title: 'Pay rent' }));
    await addReminder(db, task.id, new Date(2026, 11, 16, 11, 0));
    const desired = [
      ...(await listFutureReminders(db, now)),
      ...(await listHabitReminders(db, now)),
    ];
    expect(desired).toHaveLength(71);
    const { schedule } = reconcile(desired, [], now);
    expect(schedule).toHaveLength(MAX_SCHEDULED);
    expect(schedule[0].title).toBe('Pay rent');
  });
});
