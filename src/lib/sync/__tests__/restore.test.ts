import { addReminder } from '@/features/plan/data/reminders-repo';
import { addSubtask } from '@/features/plan/data/subtasks-repo';
import { createProject } from '@/features/plan/data/projects-repo';
import { createTask, getTask, updateTask } from '@/features/plan/data/tasks-repo';
import { projectInputSchema, taskInputSchema } from '@/features/plan/domain/schema';
import { migrations } from '@/lib/db/migrations';

import { createCloudFake } from '../../../../jest/cloud-fake';
import { createTestDb } from '../../../../jest/sqlite-node';
import { pendingCount } from '../outbox';
import { cloudSummary, isLocalEmpty, restoreFromCloud } from '../restore';
import { uploadPending } from '../uploader';

/** A phone with some data, backed up to a fresh fake cloud. */
async function backedUpPhone() {
  const phone = await createTestDb(migrations);
  const fake = createCloudFake();
  const project = await createProject(phone, projectInputSchema.parse({ name: 'Move flat' }));
  const task = await createTask(
    phone,
    taskInputSchema.parse({ title: 'Book van', project_id: project.id, due_date: '2026-12-20' }),
  );
  await addSubtask(phone, task.id, 'Compare prices');
  await addReminder(phone, task.id, new Date('2026-12-19T09:00:00Z'));
  await uploadPending(phone, fake.cloud);
  return { phone, fake, project, task };
}

describe('restore', () => {
  it('knows when a phone is empty and what the cloud holds', async () => {
    const { phone, fake } = await backedUpPhone();
    expect(await isLocalEmpty(phone)).toBe(false);
    expect(await isLocalEmpty(await createTestDb(migrations))).toBe(true);
    expect(await cloudSummary(fake.cloud)).toEqual({ projects: 1, tasks: 1 });
  });

  it('puts everything back on a new phone, without queueing it for backup again', async () => {
    const { phone, fake } = await backedUpPhone();
    const newPhone = await createTestDb(migrations);
    expect(await restoreFromCloud(newPhone, fake.cloud)).toBe(4);

    for (const table of ['projects', 'tasks', 'subtasks', 'task_reminders']) {
      expect(await newPhone.all(`SELECT * FROM ${table}`)).toEqual(
        await phone.all(`SELECT * FROM ${table}`),
      );
    }
    expect(await pendingCount(newPhone)).toBe(0);
  });

  it('accepts the cloud’s timestamp format', async () => {
    const { fake, task } = await backedUpPhone();
    const stored = fake.rows('tasks')[0];
    stored.updated_at = '2026-12-16T10:00:00+00:00';
    stored.created_at = '2026-12-16T10:00:00.5+00:00';
    const newPhone = await createTestDb(migrations);
    await restoreFromCloud(newPhone, fake.cloud);
    expect(await getTask(newPhone, task.id)).toMatchObject({
      updated_at: '2026-12-16T10:00:00.000Z',
      created_at: '2026-12-16T10:00:00.500Z',
    });
  });

  it('never overwrites something newer on the phone', async () => {
    const { phone, fake, task } = await backedUpPhone();
    await updateTask(
      phone,
      task.id,
      taskInputSchema.parse({ title: 'Book a bigger van' }),
      new Date('2099-01-01'),
    );
    await restoreFromCloud(phone, fake.cloud);
    expect((await getTask(phone, task.id))?.title).toBe('Book a bigger van');
  });

  it('ignores columns the phone does not have (like the cloud’s user_id)', async () => {
    const { fake } = await backedUpPhone();
    fake.rows('projects')[0].user_id = '00000000-0000-4000-8000-000000000001';
    const newPhone = await createTestDb(migrations);
    await expect(restoreFromCloud(newPhone, fake.cloud)).resolves.toBe(4);
  });

  it('changes nothing if reading the backup fails partway', async () => {
    const { fake } = await backedUpPhone();
    const newPhone = await createTestDb(migrations);
    const flaky = {
      ...fake.cloud,
      page: async (table: Parameters<typeof fake.cloud.page>[0], from: number, to: number) => {
        if (table === 'subtasks') throw new Error('Network request failed');
        return fake.cloud.page(table, from, to);
      },
    };
    await expect(restoreFromCloud(newPhone, flaky)).rejects.toThrow('Network request failed');
    expect(await isLocalEmpty(newPhone)).toBe(true);
  });
});
