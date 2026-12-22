import { migrations } from '@/lib/db/migrations';
import { localDateTimeToIso } from '@/lib/time';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { taskInputSchema } from '../../domain/schema';
import {
  addReminder,
  deleteReminder,
  listFutureReminders,
  listReminders,
  moveReminder,
} from '../reminders-repo';
import { createTask, setTaskDone, updateTask } from '../tasks-repo';

const input = (fields: Parameters<typeof taskInputSchema.parse>[0]) =>
  taskInputSchema.parse(fields);
const now = new Date('2026-12-16T00:00:00.000Z');

describe('reminders repository (real SQLite)', () => {
  it('lists only future reminders of open tasks, soonest first, with the task title', async () => {
    const db = await createTestDb(migrations);
    const a = await createTask(db, input({ title: 'A' }));
    const b = await createTask(db, input({ title: 'B' }));
    await addReminder(db, a.id, new Date('2026-12-18T09:00:00Z'));
    await addReminder(db, b.id, new Date('2026-12-17T09:00:00Z'));
    await addReminder(db, a.id, new Date('2026-12-15T09:00:00Z')); // already passed
    const done = await createTask(db, input({ title: 'Done' }));
    await addReminder(db, done.id, new Date('2026-12-20T09:00:00Z'));
    await setTaskDone(db, done.id, true);

    expect((await listFutureReminders(db, now)).map((r) => [r.title, r.fire_at])).toEqual([
      ['B', '2026-12-17T09:00:00.000Z'],
      ['A', '2026-12-18T09:00:00.000Z'],
    ]);
  });

  it('moves (snoozes) and deletes a reminder, queueing both for backup', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(db, input({ title: 'A' }));
    const r = await addReminder(db, task.id, new Date('2026-12-18T09:00:00Z'));
    await moveReminder(db, r.id, new Date('2026-12-18T09:10:00Z'));
    expect((await listReminders(db, task.id)).map((x) => x.fire_at)).toEqual([
      '2026-12-18T09:10:00.000Z',
    ]);
    await deleteReminder(db, r.id);
    expect(await listReminders(db, task.id)).toEqual([]);
    const ops = await db.all<{ op: string }>(
      "SELECT op FROM sync_outbox WHERE entity = 'task_reminders' ORDER BY rowid",
    );
    expect(ops.map((o) => o.op)).toEqual(['insert', 'update', 'delete']);
  });

  it('moves reminders with the task when its date or time changes', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(
      db,
      input({ title: 'Meeting', due_date: '2026-12-20', due_time: '10:00' }),
    );
    const hourBefore = new Date(Date.parse(localDateTimeToIso('2026-12-20', '09:00')));
    await addReminder(db, task.id, hourBefore);

    await updateTask(
      db,
      task.id,
      input({ title: 'Meeting', due_date: '2026-12-22', due_time: '15:00' }),
    );
    expect((await listReminders(db, task.id)).map((r) => r.fire_at)).toEqual([
      localDateTimeToIso('2026-12-22', '14:00'),
    ]);
  });

  it('leaves reminders alone when only the title changes', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(db, input({ title: 'A', due_date: '2026-12-20' }));
    await addReminder(db, task.id, new Date('2026-12-19T09:00:00Z'));
    await updateTask(db, task.id, input({ title: 'B', due_date: '2026-12-20' }));
    expect((await listReminders(db, task.id)).map((r) => r.fire_at)).toEqual([
      '2026-12-19T09:00:00.000Z',
    ]);
  });
});
