import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { goalInputSchema, habitInputSchema, resolutionInputSchema } from '../../domain/schema';
import {
  createGoal,
  deleteGoal,
  getGoal,
  listGoals,
  setGoalCount,
  setGoalStatus,
  updateGoal,
} from '../goals-repo';
import { createHabit, deleteHabit } from '../habits-repo';
import { addMilestone, listMilestones, moveMilestone, setMilestoneDone } from '../milestones-repo';
import {
  createResolution,
  deleteResolution,
  getResolution,
  listResolutions,
  setResolutionStatus,
  updateResolution,
} from '../resolutions-repo';

describe('goals', () => {
  it('dates a goal to its month or year, and re-dates it when the timeframe changes', async () => {
    const db = await createTestDb(migrations);
    const g = await createGoal(
      db,
      goalInputSchema.parse({ title: 'Read' }),
      new Date(2026, 11, 16, 12),
    );
    expect(g.period).toBe('2026-12');
    await updateGoal(
      db,
      g.id,
      goalInputSchema.parse({ title: 'Read', timeframe: 'year' }),
      new Date(2027, 0, 2, 12),
    );
    expect((await getGoal(db, g.id))?.period).toBe('2027');
    await updateGoal(
      db,
      g.id,
      goalInputSchema.parse({ title: 'Read more', timeframe: 'year' }),
      new Date(2027, 5, 1, 12),
    );
    expect((await getGoal(db, g.id))?.period).toBe('2027'); // same timeframe: unchanged
  });

  it('counts milestones, keeps the number at 0 or more, and moves finished goals to history', async () => {
    const db = await createTestDb(migrations);
    const g = await createGoal(
      db,
      goalInputSchema.parse({ title: 'Drive', target_count: 10, unit: 'lessons' }),
    );
    const a = await addMilestone(db, g.id, 'Licence');
    await addMilestone(db, g.id, 'Test');
    await setMilestoneDone(db, a.id, true);
    await setGoalCount(db, g.id, -3);
    expect(await getGoal(db, g.id)).toMatchObject({
      milestones_done: 1,
      milestones_total: 2,
      current_count: 0,
    });

    await setGoalStatus(db, g.id, 'achieved', new Date('2026-12-16T10:00:00Z'));
    expect(await listGoals(db)).toEqual([]);
    expect(await listGoals(db, 'finished')).toMatchObject([
      { id: g.id, finished_at: '2026-12-16T10:00:00.000Z' },
    ]);
    await setGoalStatus(db, g.id, 'active');
    expect((await getGoal(db, g.id))?.finished_at).toBeNull();
  });

  it('reorders steps', async () => {
    const db = await createTestDb(migrations);
    const g = await createGoal(db, goalInputSchema.parse({ title: 'Drive' }));
    await addMilestone(db, g.id, 'One');
    const two = await addMilestone(db, g.id, 'Two');
    await moveMilestone(db, two.id, -1);
    expect((await listMilestones(db, g.id)).map((m) => m.title)).toEqual(['Two', 'One']);
  });

  it('deleting a goal removes its steps and unlinks resolutions', async () => {
    const db = await createTestDb(migrations);
    const g = await createGoal(db, goalInputSchema.parse({ title: 'Drive' }));
    await addMilestone(db, g.id, 'Licence');
    const r = await createResolution(
      db,
      resolutionInputSchema.parse({ year: 2027, title: 'Drive', goal_id: g.id }),
    );
    await deleteGoal(db, g.id);
    expect(await getGoal(db, g.id)).toBeNull();
    expect(await listMilestones(db, g.id)).toEqual([]);
    expect((await getResolution(db, r.id))?.goal_id).toBeNull();
  });
});

describe('resolutions', () => {
  it('links habits, keeps the links in step with edits, and drops deleted habits', async () => {
    const db = await createTestDb(migrations);
    const run = await createHabit(db, habitInputSchema.parse({ name: 'Run' }));
    const stretch = await createHabit(db, habitInputSchema.parse({ name: 'Stretch' }));
    const r = await createResolution(
      db,
      resolutionInputSchema.parse({ year: 2027, title: 'Get fit', habit_ids: [run.id] }),
    );
    expect((await getResolution(db, r.id))?.habit_ids).toEqual([run.id]);

    await updateResolution(
      db,
      r.id,
      resolutionInputSchema.parse({ year: 2027, title: 'Get fit', habit_ids: [stretch.id] }),
    );
    expect((await getResolution(db, r.id))?.habit_ids).toEqual([stretch.id]);

    await deleteHabit(db, stretch.id);
    expect((await getResolution(db, r.id))?.habit_ids).toEqual([]);
  });

  it('lists by year, records kept or not, and deletes with its links', async () => {
    const db = await createTestDb(migrations);
    const run = await createHabit(db, habitInputSchema.parse({ name: 'Run' }));
    const r = await createResolution(
      db,
      resolutionInputSchema.parse({ year: 2027, title: 'Get fit', habit_ids: [run.id] }),
    );
    await createResolution(db, resolutionInputSchema.parse({ year: 2026, title: 'Old' }));
    expect((await listResolutions(db, 2027)).map((x) => x.title)).toEqual(['Get fit']);
    await setResolutionStatus(db, r.id, 'kept');
    expect((await getResolution(db, r.id))?.status).toBe('kept');
    await deleteResolution(db, r.id);
    expect(await listResolutions(db, 2027)).toEqual([]);
    expect(await db.all('SELECT * FROM resolution_habits WHERE deleted_at IS NULL')).toEqual([]);
  });
});
