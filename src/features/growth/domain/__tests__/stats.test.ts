import { completionRate, heatmap, percentLabel } from '../stats';
import type { HabitRules } from '../types';

const daily: HabitRules = {
  schedule: { kind: 'daily' },
  pauses: [],
  target: 1,
  start: '2026-12-01',
};
const logsOf = (...days: string[]) => new Map(days.map((d) => [d, 1]));

describe('completionRate', () => {
  it('is done days over due days, from the habit start to today', () => {
    // 1–15 Dec due (today, 16, not done yet so not counted); 6 done
    const logs = logsOf(
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
    );
    expect(completionRate(daily, logs, '2026-12-01', '2026-12-31', '2026-12-16')).toBeCloseTo(
      6 / 15,
    );
  });

  it('counts today once it is done', () => {
    expect(
      completionRate(daily, logsOf('2026-12-16'), '2026-12-16', '2026-12-16', '2026-12-16'),
    ).toBe(1);
  });

  it('is null when nothing was due yet', () => {
    expect(completionRate(daily, new Map(), '2026-12-16', '2026-12-16', '2026-12-16')).toBeNull();
    expect(
      completionRate(
        { ...daily, start: '2027-01-05' },
        new Map(),
        '2027-01-01',
        '2027-01-31',
        '2026-12-16',
      ),
    ).toBeNull();
  });

  it('leaves out paused days and days that are not due', () => {
    const rules: HabitRules = {
      ...daily,
      schedule: { kind: 'weekdays', days: [1, 3, 5] },
      pauses: [{ from: '2026-12-07', to: '2026-12-14' }],
    };
    // due & unpaused up to Tue 15: Wed 2, Fri 4, Mon 14 → 3; done: 2, 14
    expect(
      completionRate(
        rules,
        logsOf('2026-12-02', '2026-12-14'),
        '2026-12-01',
        '2026-12-31',
        '2026-12-15',
      ),
    ).toBeCloseTo(2 / 3);
  });

  it('scores per-week habits by week, capped at the number', () => {
    const rules: HabitRules = {
      ...daily,
      schedule: { kind: 'per_week', times: 2 },
      start: '2026-11-30',
    };
    // week 30 Nov: 4 done → 1; week 7 Dec: 1 done → 0.5; this week (14 Dec) not met yet → skipped
    const logs = logsOf('2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-08');
    expect(completionRate(rules, logs, '2026-11-30', '2026-12-31', '2026-12-16')).toBeCloseTo(0.75);
  });
});

describe('percentLabel', () => {
  it('rounds, and shows a dash when unknown', () => {
    expect(percentLabel(0.666)).toBe('67%');
    expect(percentLabel(null)).toBe('—');
  });
});

describe('heatmap', () => {
  it('has 12 Monday-to-Sunday columns ending with this week', () => {
    const grid = heatmap(daily, new Map(), '2026-12-16');
    expect(grid).toHaveLength(12);
    expect(grid.every((c) => c.length === 7)).toBe(true);
    expect(grid[11][0].day).toBe('2026-12-14');
    expect(grid[11][6].day).toBe('2026-12-20');
    expect(grid[0][0].day).toBe('2026-09-28');
  });

  it('marks each day in words, not only by colour', () => {
    const rules: HabitRules = {
      ...daily,
      target: 8,
      start: '2026-12-10',
      pauses: [{ from: '2026-12-12', to: '2026-12-13' }],
    };
    const logs = new Map([
      ['2026-12-10', 8],
      ['2026-12-11', 3],
      ['2026-12-15', 0],
    ]);
    const cells = new Map(
      heatmap(rules, logs, '2026-12-16')
        .flat()
        .map((c) => [c.day, c]),
    );
    expect(cells.get('2026-12-09')?.state).toBe('off');
    expect(cells.get('2026-12-10')).toMatchObject({
      state: 'done',
      label: 'Thu 10 Dec: done, 8 of 8',
    });
    expect(cells.get('2026-12-11')).toMatchObject({
      state: 'partial',
      label: 'Fri 11 Dec: partly done, 3 of 8',
    });
    expect(cells.get('2026-12-12')?.state).toBe('paused');
    expect(cells.get('2026-12-15')).toMatchObject({ state: 'missed', label: 'Tue 15 Dec: missed' });
    expect(cells.get('2026-12-16')).toMatchObject({ state: 'open', label: 'Wed 16 Dec: not done' });
    expect(cells.get('2026-12-17')?.state).toBe('future');
  });

  it('never calls a per-week habit day "missed"', () => {
    const rules: HabitRules = { ...daily, schedule: { kind: 'per_week', times: 3 } };
    const cells = heatmap(rules, new Map(), '2026-12-16').flat();
    expect(cells.some((c) => c.state === 'missed')).toBe(false);
  });
});
