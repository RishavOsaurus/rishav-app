import { addDays } from '@/lib/time';

import { streakLabel, streaks } from '../streaks';
import type { HabitRules } from '../types';

const daily: HabitRules = {
  schedule: { kind: 'daily' },
  pauses: [],
  target: 1,
  start: '2026-12-01',
};
const logsOf = (...days: string[]) => new Map(days.map((d) => [d, 1]));
const range = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));

describe('daily streaks', () => {
  it('counts days in a row up to today', () => {
    const logs = logsOf(...range('2026-12-12', 5)); // 12–16
    expect(streaks(daily, logs, '2026-12-16')).toEqual({ current: 5, best: 5, unit: 'days' });
  });

  it('does not break because today is not done yet', () => {
    const logs = logsOf(...range('2026-12-12', 4)); // 12–15
    expect(streaks(daily, logs, '2026-12-16').current).toBe(4);
  });

  it('breaks on a missed past day, and keeps the best', () => {
    const logs = logsOf(...range('2026-12-02', 6), '2026-12-15', '2026-12-16'); // 2–7, gap, 15–16
    expect(streaks(daily, logs, '2026-12-16')).toEqual({ current: 2, best: 6, unit: 'days' });
  });

  it('is zero with nothing done, and ignores days before the habit existed', () => {
    expect(streaks({ ...daily, start: '2026-12-16' }, new Map(), '2026-12-16').current).toBe(0);
    expect(
      streaks({ ...daily, start: '2026-12-15' }, logsOf('2026-12-15'), '2026-12-16').current,
    ).toBe(1);
  });

  it('needs the full number for a counted habit', () => {
    const rules = { ...daily, target: 8 };
    const logs = new Map([
      ['2026-12-14', 8],
      ['2026-12-15', 9],
      ['2026-12-16', 3],
    ]);
    expect(streaks(rules, logs, '2026-12-16').current).toBe(2);
    expect(streaks(rules, logs, '2026-12-17').current).toBe(0);
  });

  it('skips paused days without breaking, for closed and open pauses', () => {
    const closed = { ...daily, pauses: [{ from: '2026-12-10', to: '2026-12-14' }] }; // 10–13 paused
    const logs = logsOf('2026-12-08', '2026-12-09', '2026-12-14', '2026-12-15');
    expect(streaks(closed, logs, '2026-12-15').current).toBe(4);

    const open = { ...daily, pauses: [{ from: '2026-12-14', to: null }] };
    expect(streaks(open, logsOf('2026-12-12', '2026-12-13'), '2026-12-16').current).toBe(2);
  });

  it('carries across a month and year end', () => {
    const logs = logsOf(...range('2026-12-29', 5)); // 29 Dec – 2 Jan
    expect(streaks(daily, logs, '2027-01-02').current).toBe(5);
  });
});

describe('weekday streaks', () => {
  // Mon, Wed, Fri
  const mwf: HabitRules = { ...daily, schedule: { kind: 'weekdays', days: [1, 3, 5] } };

  it('skips days that are not due', () => {
    // Mon 7, Wed 9, Fri 11, Mon 14, Wed 16
    const logs = logsOf('2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14', '2026-12-16');
    expect(streaks(mwf, logs, '2026-12-16').current).toBe(5);
  });

  it('breaks when a due day was missed', () => {
    const logs = logsOf('2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16'); // Fri 11 missed
    expect(streaks(mwf, logs, '2026-12-16')).toEqual({ current: 2, best: 2, unit: 'days' });
  });

  it('a tick on a day that is not due neither counts nor breaks', () => {
    const logs = logsOf('2026-12-14', '2026-12-15');
    expect(streaks(mwf, logs, '2026-12-15').current).toBe(1);
  });
});

describe('per-week streaks', () => {
  const thrice: HabitRules = {
    ...daily,
    schedule: { kind: 'per_week', times: 3 },
    start: '2026-11-30',
  };

  it('counts weeks that reached the number, and this week does not break it', () => {
    const logs = logsOf(
      '2026-11-30',
      '2026-12-02',
      '2026-12-04', // week of 30 Nov: 3
      '2026-12-07',
      '2026-12-08',
      '2026-12-13', // week of 7 Dec: 3
      '2026-12-14', // this week: 1 so far
    );
    expect(streaks(thrice, logs, '2026-12-16')).toEqual({ current: 2, best: 2, unit: 'weeks' });
  });

  it('this week counts as soon as it reaches the number', () => {
    const logs = logsOf('2026-12-14', '2026-12-15', '2026-12-16');
    expect(streaks(thrice, logs, '2026-12-16').current).toBe(1);
  });

  it('breaks on a past week that fell short', () => {
    const logs = logsOf('2026-11-30', '2026-12-01', '2026-12-02', '2026-12-07');
    expect(streaks(thrice, logs, '2026-12-16')).toEqual({ current: 0, best: 1, unit: 'weeks' });
  });

  it('a week cut short by a pause or by the start does not count against it', () => {
    const started = { ...thrice, start: '2026-12-10' }; // Thursday
    expect(
      streaks(started, logsOf('2026-12-14', '2026-12-15', '2026-12-16'), '2026-12-16').current,
    ).toBe(1);

    const paused = { ...thrice, pauses: [{ from: '2026-12-09', to: '2026-12-14' }] };
    const logs = logsOf('2026-11-30', '2026-12-01', '2026-12-02', '2026-12-07');
    expect(streaks(paused, logs, '2026-12-16').current).toBe(1);
  });
});

describe('streakLabel', () => {
  it('reads naturally', () => {
    expect(streakLabel(0, 'days')).toBe('No streak yet');
    expect(streakLabel(1, 'days')).toBe('1-day streak');
    expect(streakLabel(4, 'weeks')).toBe('4-week streak');
  });
});
