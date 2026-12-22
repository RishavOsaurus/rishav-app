import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { taskInputSchema } from '../../domain/schema';
import { addSubtask, listSubtasks, setSubtaskDone } from '../subtasks-repo';
import { createTask, getTask, setTaskDone } from '../tasks-repo';

describe('un-ticking a repeating task after work on the next one', () => {
  it('keeps the next occurrence if any of its steps were ticked', async () => {
    const db = await createTestDb(migrations);
    const task = await createTask(
      db,
      taskInputSchema.parse({
        title: 'Clean',
        due_date: '2026-12-16',
        recurrence: { kind: 'daily', interval: 1 },
      }),
    );
    await addSubtask(db, task.id, 'Kitchen');
    const { next } = await setTaskDone(db, task.id, true, new Date('2026-12-16T10:00:00Z'));
    const [step] = await listSubtasks(db, next!.id);
    await setSubtaskDone(db, step.id, true, new Date('2026-12-16T11:00:00Z'));

    await setTaskDone(db, task.id, false, new Date('2026-12-16T12:00:00Z'));
    expect(await getTask(db, next!.id)).not.toBeNull();
    expect((await listSubtasks(db, next!.id)).map((s) => s.done)).toEqual([1]);
  });
});
