import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { taskInputSchema } from '../../domain/schema';
import { addSubtask, listSubtasks } from '../subtasks-repo';
import { createTask, listOpenTasks, setTaskDone } from '../tasks-repo';

describe('un-ticking a repeating task', () => {
  it('takes back the next occurrence it created, so there is no duplicate', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(
      db,
      taskInputSchema.parse({
        title: 'Water plants',
        due_date: '2026-12-16',
        recurrence: { kind: 'daily', interval: 1 },
      }),
    );
    await addSubtask(db, task.id, 'Balcony');
    const { next } = await setTaskDone(db, task.id, true, new Date('2026-12-16T10:00:00Z'));

    await setTaskDone(db, task.id, false, new Date('2026-12-16T10:00:05Z'));
    const open = await listOpenTasks(db);
    expect(open.map((t) => [t.id, t.due_date])).toEqual([[task.id, '2026-12-16']]);
    expect(await listSubtasks(db, next!.id)).toEqual([]);
  });

  it('leaves the next occurrence alone once it has been changed', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(
      db,
      taskInputSchema.parse({
        title: 'Water plants',
        due_date: '2026-12-16',
        recurrence: { kind: 'daily', interval: 1 },
      }),
    );
    const { next } = await setTaskDone(db, task.id, true, new Date('2026-12-16T10:00:00Z'));
    await setTaskDone(db, next!.id, true, new Date('2026-12-17T10:00:00Z')); // already worked on
    await setTaskDone(db, task.id, false, new Date('2026-12-17T11:00:00Z'));
    expect((await listOpenTasks(db)).map((t) => t.id)).toContain(task.id);
    expect(
      (
        await db.get<{ completed_at: string }>('SELECT completed_at FROM tasks WHERE id = ?', [
          next!.id,
        ])
      )?.completed_at,
    ).not.toBeNull();
  });
});
