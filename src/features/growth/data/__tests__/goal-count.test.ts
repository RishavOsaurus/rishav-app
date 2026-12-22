import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { goalInputSchema } from '../../domain/schema';
import { createGoal, getGoal, stepGoalCount } from '../goals-repo';

describe('goal count', () => {
  it('steps the stored count, so quick taps all count and it never goes below 0', async () => {
    const db = await createTestDb(migrations);
    const g = await createGoal(db, goalInputSchema.parse({ title: 'Read', target_count: 12 }));
    await Promise.all([
      stepGoalCount(db, g.id, 1),
      stepGoalCount(db, g.id, 1),
      stepGoalCount(db, g.id, 1),
    ]);
    expect((await getGoal(db, g.id))?.current_count).toBe(3);
    await stepGoalCount(db, g.id, -5);
    expect((await getGoal(db, g.id))?.current_count).toBe(0);
  });
});
