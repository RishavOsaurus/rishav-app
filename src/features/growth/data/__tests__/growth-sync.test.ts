import { migrations } from '@/lib/db/migrations';
import { pendingCount } from '@/lib/sync/outbox';
import { growthSummary, isLocalEmpty, restoreFromCloud } from '@/lib/sync/restore';
import { uploadPending } from '@/lib/sync/uploader';

import { createCloudFake } from '../../../../../jest/cloud-fake';
import { createTestDb } from '../../../../../jest/sqlite-node';
import { goalInputSchema, habitInputSchema, resolutionInputSchema } from '../../domain/schema';
import { createGoal, setGoalStatus } from '../goals-repo';
import { toggleDay } from '../habit-logs-repo';
import { createHabit, setHabitArchived } from '../habits-repo';
import { addMilestone } from '../milestones-repo';
import { createResolution } from '../resolutions-repo';

const TABLES = ['goals', 'milestones', 'habits', 'habit_logs', 'resolutions', 'resolution_habits'];

describe('backing up goals and habits', () => {
  it('uploads every new table and restores it onto a new phone', async () => {
    const phone = await createTestDb(migrations);
    const fake = createCloudFake();
    const habit = await createHabit(phone, habitInputSchema.parse({ name: 'Run' }));
    await toggleDay(phone, habit, '2026-12-16', '2026-12-16');
    await setHabitArchived(phone, habit.id, true);
    const goal = await createGoal(phone, goalInputSchema.parse({ title: 'Marathon' }));
    await addMilestone(phone, goal.id, '10 km');
    await setGoalStatus(phone, goal.id, 'achieved');
    await createResolution(
      phone,
      resolutionInputSchema.parse({
        year: 2027,
        title: 'Run more',
        goal_id: goal.id,
        habit_ids: [habit.id],
      }),
    );

    expect((await uploadPending(phone, fake.cloud)).failed).toBeNull();
    expect(await pendingCount(phone)).toBe(0);
    expect(await growthSummary(fake.cloud)).toEqual({ habits: 1, goals: 1 });

    const newPhone = await createTestDb(migrations);
    expect(await isLocalEmpty(newPhone)).toBe(true);
    expect(await restoreFromCloud(newPhone, fake.cloud)).toBe(6);
    for (const table of TABLES) {
      expect(await newPhone.all(`SELECT * FROM ${table}`)).toEqual(
        await phone.all(`SELECT * FROM ${table}`),
      );
    }
    expect(await pendingCount(newPhone)).toBe(0);
  });
});
