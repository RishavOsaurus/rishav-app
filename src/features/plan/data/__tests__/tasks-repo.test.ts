import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { taskInputSchema } from '../../domain/schema';
import { addReminder, listFutureReminders, listReminders } from '../reminders-repo';
import { addSubtask, listSubtasks, moveSubtask, setSubtaskDone } from '../subtasks-repo';
import {
  createTask,
  deleteTask,
  getTask,
  listCompletedTasks,
  listOpenTasks,
  openTaskCountsByDay,
  searchTasks,
  setTaskDone,
  updateTask,
} from '../tasks-repo';

const at = (iso: string) => new Date(iso);
const input = (fields: Parameters<typeof taskInputSchema.parse>[0]) =>
  taskInputSchema.parse(fields);
const outbox = (db: Awaited<ReturnType<typeof createTestDb>>) =>
  db.all<{ entity: string; op: string; entity_id: string }>(
    'SELECT entity, op, entity_id FROM sync_outbox ORDER BY rowid',
  );

describe('tasks repository (real SQLite)', () => {
  it('creates a task and queues it for backup in the same step', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(
      db,
      input({ title: 'Pay rent', due_date: '2026-12-20' }),
      at('2026-12-16T08:00:00Z'),
    );
    expect(await getTask(db, task.id)).toMatchObject({
      title: 'Pay rent',
      due_date: '2026-12-20',
      priority: 0,
    });
    expect(await outbox(db)).toEqual([{ entity: 'tasks', op: 'insert', entity_id: task.id }]);
  });

  it('updates a task and queues the change', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(db, input({ title: 'Draft' }));
    await updateTask(db, task.id, input({ title: 'Final', priority: 3 }));
    expect(await getTask(db, task.id)).toMatchObject({ title: 'Final', priority: 3 });
    expect((await outbox(db)).map((e) => e.op)).toEqual(['insert', 'update']);
  });

  it('lists open tasks with subtask counts and hides done ones', async () => {
    const db = await createTestDb(migrations);
    const a = await createTask(db, input({ title: 'A' }));
    const b = await createTask(db, input({ title: 'B' }));
    const s = await addSubtask(db, a.id, 'step 1');
    await addSubtask(db, a.id, 'step 2');
    await setSubtaskDone(db, s.id, true);
    await setTaskDone(db, b.id, true);
    const open = await listOpenTasks(db);
    expect(open.map((t) => [t.title, t.subtasks_done, t.subtasks_total])).toEqual([['A', 1, 2]]);
    expect((await listCompletedTasks(db)).map((t) => t.title)).toEqual(['B']);
  });

  it('un-completes a task', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(db, input({ title: 'A' }));
    await setTaskDone(db, task.id, true);
    await setTaskDone(db, task.id, false);
    expect((await getTask(db, task.id))?.completed_at).toBeNull();
  });

  it('completing a repeating task keeps history and creates the next one with fresh subtasks and moved reminders', async () => {
    const db = await createTestDb(migrations);
    const now = at('2026-12-16T10:00:00Z');
    const task = await createTask(
      db,
      input({
        title: 'Water plants',
        due_date: '2026-12-16',
        recurrence: { kind: 'daily', interval: 2 },
      }),
      now,
    );
    const sub = await addSubtask(db, task.id, 'Balcony', now);
    await setSubtaskDone(db, sub.id, true, now);
    await addReminder(db, task.id, at('2026-12-16T18:00:00Z'), now);

    const { next } = await setTaskDone(db, task.id, true, now);
    expect(next).toMatchObject({
      title: 'Water plants',
      due_date: '2026-12-18',
      completed_at: null,
    });
    expect((await getTask(db, task.id))?.completed_at).not.toBeNull();
    expect((await listSubtasks(db, next!.id)).map((s) => [s.title, s.done])).toEqual([
      ['Balcony', 0],
    ]);
    expect((await listReminders(db, next!.id)).map((r) => r.fire_at)).toEqual([
      '2026-12-18T18:00:00.000Z',
    ]);
  });

  it('completing twice does not create two next occurrences', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(
      db,
      input({ title: 'Daily', due_date: '2026-12-16', recurrence: { kind: 'daily', interval: 1 } }),
    );
    await setTaskDone(db, task.id, true, at('2026-12-16T10:00:00Z'));
    const again = await setTaskDone(db, task.id, true, at('2026-12-16T10:00:01Z'));
    expect(again.next).toBeNull();
    expect(await listOpenTasks(db)).toHaveLength(1);
  });

  it('soft-deletes a task with its subtasks and reminders, and queues all of it', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(db, input({ title: 'A' }));
    await addSubtask(db, task.id, 's');
    await addReminder(db, task.id, at('2099-01-01T00:00:00Z'));
    await deleteTask(db, task.id);
    expect(await getTask(db, task.id)).toBeNull();
    expect(await listSubtasks(db, task.id)).toEqual([]);
    expect(await listFutureReminders(db)).toEqual([]);
    const deletes = (await outbox(db)).filter((e) => e.op === 'delete').map((e) => e.entity);
    expect(deletes.sort()).toEqual(['subtasks', 'task_reminders', 'tasks']);
    // Still in the table, marked deleted, so the deletion can be backed up.
    expect(await db.get('SELECT deleted_at FROM tasks WHERE id = ?', [task.id])).toEqual({
      deleted_at: expect.any(String),
    });
  });

  it('rolls back everything if part of a change fails', async () => {
    const db = await createTestDb(migrations);
    await expect(
      db.transaction(async (tx) => {
        await tx.run(
          "INSERT INTO sync_outbox (id, entity, entity_id, op, payload, created_at) VALUES ('x','tasks','t','insert','{}','now')",
        );
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await outbox(db)).toEqual([]);
  });

  it('counts open tasks per day for the calendar', async () => {
    const db = await createTestDb(migrations);
    await createTask(db, input({ title: 'a', due_date: '2026-12-16' }));
    await createTask(db, input({ title: 'b', due_date: '2026-12-16' }));
    await createTask(db, input({ title: 'c', due_date: '2027-01-02' }));
    expect(await openTaskCountsByDay(db, '2026-12-01', '2026-12-31')).toEqual({ '2026-12-16': 2 });
  });

  it('searches title and description, treating % and _ literally, with filters', async () => {
    const db = await createTestDb(migrations);
    await createTask(db, input({ title: 'Save 50% more', priority: 3 }));
    await createTask(db, input({ title: 'Call bank', description: 'about the 50 rupee fee' }));
    const done = await createTask(db, input({ title: 'Old 50 thing' }));
    await setTaskDone(db, done.id, true);
    expect((await searchTasks(db, { text: '50%' })).map((t) => t.title)).toEqual(['Save 50% more']);
    expect(
      (await searchTasks(db, { text: '50', status: 'open' })).map((t) => t.title).sort(),
    ).toEqual(['Call bank', 'Save 50% more']);
    expect((await searchTasks(db, { priority: 3 })).map((t) => t.title)).toEqual(['Save 50% more']);
    expect((await searchTasks(db, { text: '50', status: 'done' })).map((t) => t.title)).toEqual([
      'Old 50 thing',
    ]);
  });

  it('reorders subtasks', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(db, input({ title: 'A' }));
    await addSubtask(db, task.id, 'one');
    const two = await addSubtask(db, task.id, 'two');
    await moveSubtask(db, two.id, -1);
    expect((await listSubtasks(db, task.id)).map((s) => s.title)).toEqual(['two', 'one']);
  });
});
