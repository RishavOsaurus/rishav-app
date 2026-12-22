import { migrations } from '@/lib/db/migrations';
import { localDateTimeToIso } from '@/lib/time';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { taskInputSchema } from '../../domain/schema';
import { listReminders } from '../reminders-repo';
import { createTask, saveTaskEdits } from '../tasks-repo';

const local = (date: string, time: string) => new Date(localDateTimeToIso(date, time));
const fireTimes = async (db: Awaited<ReturnType<typeof createTestDb>>, id: string) =>
  (await listReminders(db, id)).map((r) => r.fire_at);

describe('saveTaskEdits', () => {
  it('makes the reminders match the form: adds, moves and removes', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(
      db,
      taskInputSchema.parse({ title: 'A', due_date: '2026-12-20' }),
      new Date(),
      [local('2026-12-19', '18:00'), local('2026-12-20', '09:00')],
    );
    const [eve, morning] = await listReminders(db, task.id);

    await saveTaskEdits(
      db,
      task.id,
      taskInputSchema.parse({ title: 'A', due_date: '2026-12-20' }),
      [
        { id: eve.id, at: local('2026-12-19', '20:00'), touched: true },
        { id: null, at: local('2026-12-20', '07:00'), touched: true },
      ],
    );
    expect(await fireTimes(db, task.id)).toEqual([
      local('2026-12-19', '20:00').toISOString(),
      local('2026-12-20', '07:00').toISOString(),
    ]);
    expect((await listReminders(db, task.id)).map((r) => r.id)).not.toContain(morning.id);
  });

  it('moves untouched reminders with a new due date, but not ones just set by hand', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(
      db,
      taskInputSchema.parse({ title: 'A', due_date: '2026-12-20', due_time: '10:00' }),
      new Date(),
      [local('2026-12-20', '09:00'), local('2026-12-19', '10:00')],
    );
    const [dayBefore, hourBefore] = await listReminders(db, task.id);

    await saveTaskEdits(
      db,
      task.id,
      taskInputSchema.parse({ title: 'A', due_date: '2026-12-22', due_time: '10:00' }),
      [
        { id: hourBefore.id, at: new Date(hourBefore.fire_at), touched: false },
        { id: dayBefore.id, at: local('2026-12-21', '08:00'), touched: true },
      ],
    );
    expect(await fireTimes(db, task.id)).toEqual([
      local('2026-12-21', '08:00').toISOString(),
      local('2026-12-22', '09:00').toISOString(),
    ]);
  });
});
