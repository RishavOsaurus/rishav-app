import { addSubtask } from '@/features/plan/data/subtasks-repo';
import { createProject } from '@/features/plan/data/projects-repo';
import { createTask, updateTask } from '@/features/plan/data/tasks-repo';
import { projectInputSchema, taskInputSchema } from '@/features/plan/domain/schema';
import { migrations } from '@/lib/db/migrations';

import { createCloudFake } from '../../../../jest/cloud-fake';
import { createTestDb } from '../../../../jest/sqlite-node';
import { pendingCount } from '../outbox';
import { backoffMs, uploadPending } from '../uploader';

const task = (title: string, project_id: string | null = null) =>
  taskInputSchema.parse({ title, project_id });

describe('uploadPending', () => {
  it('uploads waiting changes and empties the outbox', async () => {
    const db = await createTestDb(migrations);
    const fake = createCloudFake();
    const t = await createTask(db, task('Pay rent'));
    await addSubtask(db, t.id, 'Transfer');

    expect(await uploadPending(db, fake.cloud)).toEqual({ uploaded: 2, failed: null });
    expect(await pendingCount(db)).toBe(0);
    expect(fake.rows('tasks')).toEqual([expect.objectContaining({ id: t.id, title: 'Pay rent' })]);
    expect(fake.rows('subtasks')).toHaveLength(1);
  });

  it('sends only the newest version of a row changed several times', async () => {
    const db = await createTestDb(migrations);
    const fake = createCloudFake();
    const t = await createTask(db, task('v1'));
    await updateTask(db, t.id, task('v2'));
    await updateTask(db, t.id, task('v3'));
    await uploadPending(db, fake.cloud);
    expect(fake.calls).toEqual([{ table: 'tasks', ids: [t.id] }]);
    expect(fake.rows('tasks')[0].title).toBe('v3');
  });

  it('uploads parents before children', async () => {
    const db = await createTestDb(migrations);
    const fake = createCloudFake();
    // Created child-last but changed so the child's entry is older than the project's last change.
    const p = await createProject(db, projectInputSchema.parse({ name: 'P' }));
    const t = await createTask(db, task('T', p.id));
    await addSubtask(db, t.id, 'S');
    await uploadPending(db, fake.cloud);
    expect(fake.calls.map((c) => c.table)).toEqual(['projects', 'tasks', 'subtasks']);
  });

  it('keeps changes when the cloud fails, notes the error, and retries later', async () => {
    const db = await createTestDb(migrations);
    const fake = createCloudFake();
    await createTask(db, task('Offline'));
    fake.failNextUpsert('Network request failed');

    expect(await uploadPending(db, fake.cloud)).toEqual({
      uploaded: 0,
      failed: 'Network request failed',
    });
    expect(await pendingCount(db)).toBe(1);
    const entry = await db.get<{ attempts: number; last_error: string }>(
      'SELECT attempts, last_error FROM sync_outbox',
    );
    expect(entry).toEqual({ attempts: 1, last_error: 'Network request failed' });
    expect(JSON.stringify(entry)).not.toContain('Offline'); // the error never carries the data

    expect(await uploadPending(db, fake.cloud)).toEqual({ uploaded: 1, failed: null });
    expect(await pendingCount(db)).toBe(0);
  });

  it('keeps what already went through when a later table fails', async () => {
    const db = await createTestDb(migrations);
    const fake = createCloudFake();
    const p = await createProject(db, projectInputSchema.parse({ name: 'P' }));
    await createTask(db, task('T', p.id));
    fake.failNextUpsert('timeout', 'tasks');
    await uploadPending(db, fake.cloud);
    expect(fake.rows('projects')).toHaveLength(1);
    const left = await db.all<{ entity: string }>('SELECT entity FROM sync_outbox');
    expect(left).toEqual([{ entity: 'tasks' }]);
  });

  it('keeps a change made while an upload is in flight', async () => {
    const db = await createTestDb(migrations);
    const fake = createCloudFake();
    const t = await createTask(db, task('v1'));
    const slow = {
      ...fake.cloud,
      upsert: async (...args: Parameters<typeof fake.cloud.upsert>) => {
        await updateTask(db, t.id, task('v2')); // edited mid-upload
        slow.upsert = fake.cloud.upsert;
        return fake.cloud.upsert(...args);
      },
    };
    await uploadPending(db, slow);
    // The v2 change was queued after the batch was read; it goes up next.
    expect(fake.rows('tasks')[0].title).toBe('v2');
    expect(await pendingCount(db)).toBe(0);
  });
});

describe('backoffMs', () => {
  it('doubles from 5 seconds up to 5 minutes', () => {
    expect([1, 2, 3, 4, 10].map(backoffMs)).toEqual([5_000, 10_000, 20_000, 40_000, 300_000]);
  });
});
