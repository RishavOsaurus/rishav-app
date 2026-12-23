import { goalInputSchema, habitInputSchema, resolutionInputSchema } from '../schema';

describe('habitInputSchema', () => {
  it('needs only a name; a simple tick drops any unit', () => {
    expect(habitInputSchema.parse({ name: ' Read ', unit: 'pages' })).toEqual({
      name: 'Read',
      description: null,
      target: 1,
      unit: null,
      schedule: { kind: 'daily' },
      reminder_time: null,
      alert_style: 'notification',
    });
  });

  it('keeps a counted habit’s unit and checks the schedule', () => {
    expect(habitInputSchema.parse({ name: 'Water', target: 8, unit: 'glasses' }).unit).toBe(
      'glasses',
    );
    expect(
      habitInputSchema.safeParse({ name: 'X', schedule: { kind: 'weekdays', days: [] } }).success,
    ).toBe(false);
    expect(
      habitInputSchema.safeParse({ name: 'X', schedule: { kind: 'per_week', times: 8 } }).success,
    ).toBe(false);
    expect(habitInputSchema.safeParse({ name: 'X', target: 1000 }).success).toBe(false);
    expect(habitInputSchema.safeParse({ name: '' }).success).toBe(false);
    expect(habitInputSchema.safeParse({ name: 'X', reminder_time: '25:00' }).success).toBe(false);
  });
});

describe('goalInputSchema', () => {
  it('defaults to this month and drops a unit without a number', () => {
    const g = goalInputSchema.parse({ title: 'Read', unit: 'books' });
    expect(g).toMatchObject({ timeframe: 'month', target_count: null, unit: null });
  });

  it('refuses a target date before the start', () => {
    const r = goalInputSchema.safeParse({
      title: 'A',
      start_date: '2026-12-10',
      target_date: '2026-12-01',
    });
    expect(r.success).toBe(false);
  });
});

describe('resolutionInputSchema', () => {
  it('takes a year, a title and optional links', () => {
    expect(resolutionInputSchema.parse({ year: 2027, title: 'Get fit' })).toEqual({
      year: 2027,
      title: 'Get fit',
      description: null,
      goal_id: null,
      habit_ids: [],
    });
    expect(
      resolutionInputSchema.safeParse({ year: 2027, title: 'X', habit_ids: ['nope'] }).success,
    ).toBe(false);
  });
});
