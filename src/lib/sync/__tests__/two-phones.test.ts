import { QueryClient } from '@tanstack/react-query';

import { getHabit, createHabit } from '@/features/growth/data/habits-repo';
import { logsOf, setCount } from '@/features/growth/data/habit-logs-repo';
import { habitInputSchema } from '@/features/growth/domain/schema';
import { createPerson, getPerson, updatePerson } from '@/features/people/data/people-repo';
import { personInputSchema } from '@/features/people/domain/schema';
import { createTask, getTask, updateTask } from '@/features/plan/data/tasks-repo';
import { taskInputSchema } from '@/features/plan/domain/schema';
import { syncNow } from '@/features/profile/sync-now';
import { setAppDb } from '@/lib/db/app-db';
import type { Db } from '@/lib/db/database';
import { migrations } from '@/lib/db/migrations';

import { createCloudFake } from '../../../../jest/cloud-fake';
import { createTestDb } from '../../../../jest/sqlite-node';
import { stopBackups } from '../backup-engine';
import { pendingCount } from '../outbox';

const at = (minute: number) => new Date(2026, 11, 24, 10, minute);
const task = (title: string) => taskInputSchema.parse({ title });
const today = '2026-12-24';

describe('two phones', () => {
  let a: Db;
  let b: Db;
  let fake: ReturnType<typeof createCloudFake>;
  const sync = async (phone: Db) => {
    setAppDb(phone);
    await syncNow(new QueryClient(), fake.cloud);
  };
  beforeEach(async () => {
    a = await createTestDb(migrations);
    b = await createTestDb(migrations);
    fake = createCloudFake();
  });
  afterEach(() => {
    stopBackups();
    setAppDb(null);
  });

  it('see each other’s changes, and the newest change wins whoever syncs last', async () => {
    const t = await createTask(a, task('First'), at(0));
    await sync(a);
    await sync(b);
    await updateTask(b, t.id, task('Older, from B'), at(1));
    await updateTask(a, t.id, task('Newer, from A'), at(2));
    await sync(a);
    await sync(b);
    await sync(a);
    expect((await getTask(a, t.id))?.title).toBe('Newer, from A');
    expect((await getTask(b, t.id))?.title).toBe('Newer, from A');
    expect(fake.rows('tasks')).toMatchObject([{ title: 'Newer, from A' }]);
    expect(await pendingCount(b)).toBe(0);
  });

  it('can both tick the same habit on the same day', async () => {
    const h = await createHabit(a, habitInputSchema.parse({ name: 'Water', target: 8 }), at(0));
    await sync(a);
    await sync(b);
    await setCount(a, h.id, today, 3, today, at(1));
    await setCount(b, h.id, today, 5, today, at(2));
    await sync(a);
    await sync(b);
    await sync(a);
    expect(await getHabit(b, h.id)).not.toBeNull();
    for (const phone of [a, b]) expect((await logsOf(phone, h.id)).get(today)).toBe(5);
    // A new phone, with both counts in the cloud, still restores.
    const c = await createTestDb(migrations);
    await sync(c);
    expect((await logsOf(c, h.id)).get(today)).toBe(5);
  });

  it('can both add a birthday to the same person', async () => {
    const person = (day?: number) =>
      personInputSchema(today).parse({
        name: 'Sita',
        birthday: day ? { month: 3, day } : undefined,
      });
    const p = await createPerson(a, person(), at(0));
    await sync(a);
    await sync(b);
    await updatePerson(a, p.id, person(14), at(2));
    await updatePerson(b, p.id, person(15), at(1));
    await sync(b);
    await sync(a);
    await sync(b);
    for (const phone of [a, b]) {
      expect((await getPerson(phone, p.id))?.birthday).toMatchObject({ day: 14 });
    }
  });

  it('says why when the cloud can’t be reached, and keeps the change', async () => {
    await createTask(a, task('Mine'), at(0));
    const cloud = {
      ...fake.cloud,
      page: async () => Promise.reject(new Error('Network request failed')),
      upsert: async () => Promise.reject(new Error('Network request failed')),
    };
    setAppDb(a);
    await expect(syncNow(new QueryClient(), cloud)).rejects.toThrow(
      "Couldn't reach the internet. Nothing on this phone was changed.",
    );
    expect(await pendingCount(a)).toBe(1);
  });
});
