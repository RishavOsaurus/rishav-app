import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { habitInputSchema } from '../../domain/schema';
import { heatmap } from '../../domain/stats';
import { streaks } from '../../domain/streaks';
import { logsOf, setCount, stepCount } from '../habit-logs-repo';
import { createHabit, rulesOf } from '../habits-repo';

describe('review fixes', () => {
  it('two quick + taps both count', async () => {
    const db = await createTestDb(migrations);
    const h = await createHabit(db, habitInputSchema.parse({ name: 'Water', target: 8 }));
    await Promise.all([
      stepCount(db, h.id, '2026-12-16', 1, '2026-12-16'),
      stepCount(db, h.id, '2026-12-16', 1, '2026-12-16'),
      stepCount(db, h.id, '2026-12-16', 1, '2026-12-16'),
    ]);
    expect((await logsOf(db, h.id)).get('2026-12-16')).toBe(3);
  });

  it('a day ticked before the habit was created still counts', async () => {
    const db = await createTestDb(migrations);
    const h = await createHabit(
      db,
      habitInputSchema.parse({ name: 'Read' }),
      new Date(2026, 11, 16, 9),
    );
    await setCount(db, h.id, '2026-12-14', 1, '2026-12-16');
    await setCount(db, h.id, '2026-12-15', 1, '2026-12-16');
    const logs = await logsOf(db, h.id);
    const rules = rulesOf(h, logs);
    expect(rules.start).toBe('2026-12-14');
    expect(streaks(rules, logs, '2026-12-16').current).toBe(2);
    const cell = heatmap(rules, logs, '2026-12-16')
      .flat()
      .find((c) => c.day === '2026-12-14');
    expect(cell?.state).toBe('done');
  });
});
