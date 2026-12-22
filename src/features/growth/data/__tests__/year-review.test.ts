import { migrations } from '@/lib/db/migrations';
import { addDays } from '@/lib/time';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { goalInputSchema, habitInputSchema, resolutionInputSchema } from '../../domain/schema';
import { createGoal, setGoalCount, setGoalStatus } from '../goals-repo';
import { setCount } from '../habit-logs-repo';
import { createHabit } from '../habits-repo';
import { createResolution, setResolutionStatus } from '../resolutions-repo';
import { yearReview } from '../year-review';

describe('year review', () => {
  it('gathers the year’s resolutions, finished goals and habit consistency', async () => {
    const db = await createTestDb(migrations);
    const habit = await createHabit(
      db,
      habitInputSchema.parse({ name: 'Read' }),
      new Date(2026, 11, 10, 9),
    );
    for (let i = 0; i < 4; i++) {
      // 10–13 Dec done, 14 and 15 missed; today is 16 (not counted until done)
      const day = addDays('2026-12-10', i);
      await setCount(db, habit.id, day, 1, addDays(day, 1));
    }
    const goal = await createGoal(db, goalInputSchema.parse({ title: 'Books', target_count: 4 }));
    await setGoalCount(db, goal.id, 2);
    const dropped = await createGoal(db, goalInputSchema.parse({ title: 'Guitar' }));
    await setGoalStatus(db, dropped.id, 'dropped', new Date(2026, 11, 12, 9));
    const r = await createResolution(
      db,
      resolutionInputSchema.parse({
        year: 2026,
        title: 'Read more',
        goal_id: goal.id,
        habit_ids: [habit.id],
      }),
    );
    await setResolutionStatus(db, r.id, 'kept');

    const review = await yearReview(db, 2026, '2026-12-16');
    expect(review.resolutions).toMatchObject([{ title: 'Read more', status: 'kept' }]);
    // goal 2/4 = 0.5; habit 4 of 6 due days ≈ 0.667 → average ≈ 0.583
    expect(review.resolutions[0].progress).toBeCloseTo((0.5 + 4 / 6) / 2);
    expect(review.dropped.map((g) => g.title)).toEqual(['Guitar']);
    expect(review.achieved).toEqual([]);
    expect(review.habits).toMatchObject([{ best: 4, unit: 'days' }]);
    expect(review.habits[0].rate).toBeCloseTo(4 / 6);

    const next = await yearReview(db, 2027, '2026-12-16');
    expect(next).toMatchObject({ resolutions: [], achieved: [], dropped: [], habits: [] });
  });
});
