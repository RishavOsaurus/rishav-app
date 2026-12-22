import { canLog, loggableDays } from '../log-window';
import {
  isPaused,
  isScheduled,
  parsePauses,
  parseSchedule,
  scheduleLabel,
  weekStart,
} from '../schedule';

describe('schedule', () => {
  it('finds the Monday of a week', () => {
    expect(weekStart('2026-12-16')).toBe('2026-12-14');
    expect(weekStart('2026-12-14')).toBe('2026-12-14');
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // Sunday belongs to the week before
    expect(weekStart('2027-01-01')).toBe('2026-12-28');
  });

  it('knows which days are due', () => {
    expect(isScheduled({ kind: 'daily' }, '2026-12-16')).toBe(true);
    expect(isScheduled({ kind: 'weekdays', days: [1, 3] }, '2026-12-16')).toBe(true);
    expect(isScheduled({ kind: 'weekdays', days: [1, 3] }, '2026-12-17')).toBe(false);
    expect(isScheduled({ kind: 'per_week', times: 2 }, '2026-12-17')).toBe(true);
  });

  it('treats the resume day as active again', () => {
    const pauses = [
      { from: '2026-12-10', to: '2026-12-12' },
      { from: '2026-12-15', to: null },
    ];
    expect(isPaused(pauses, '2026-12-09')).toBe(false);
    expect(isPaused(pauses, '2026-12-10')).toBe(true);
    expect(isPaused(pauses, '2026-12-11')).toBe(true);
    expect(isPaused(pauses, '2026-12-12')).toBe(false);
    expect(isPaused(pauses, '2027-03-01')).toBe(true);
  });

  it('reads stored values safely', () => {
    expect(parseSchedule('{"kind":"weekdays","days":[1,2]}')).toEqual({
      kind: 'weekdays',
      days: [1, 2],
    });
    expect(parseSchedule('nonsense')).toEqual({ kind: 'daily' });
    expect(parsePauses('[{"from":"2026-12-01","to":null},{"bad":1}]')).toEqual([
      { from: '2026-12-01', to: null },
    ]);
    expect(parsePauses('{')).toEqual([]);
  });

  it('describes a schedule in words', () => {
    expect(scheduleLabel({ kind: 'daily' })).toBe('Every day');
    expect(scheduleLabel({ kind: 'weekdays', days: [5, 1, 3] })).toBe('Mon, Wed, Fri');
    expect(scheduleLabel({ kind: 'weekdays', days: [1, 2, 3, 4, 5] })).toBe('Weekdays');
    expect(scheduleLabel({ kind: 'weekdays', days: [6, 0] })).toBe('Weekends');
    expect(scheduleLabel({ kind: 'per_week', times: 1 })).toBe('Once a week');
    expect(scheduleLabel({ kind: 'per_week', times: 3 })).toBe('3 times a week');
  });
});

describe('the 7-day window', () => {
  it('allows today and 7 days back, never the future', () => {
    expect(canLog('2026-12-16', '2026-12-16')).toBe(true);
    expect(canLog('2026-12-09', '2026-12-16')).toBe(true);
    expect(canLog('2026-12-08', '2026-12-16')).toBe(false);
    expect(canLog('2026-12-17', '2026-12-16')).toBe(false);
    expect(canLog('2026-12-28', '2027-01-02')).toBe(true);
  });

  it('lists the loggable days, newest first', () => {
    expect(loggableDays('2026-12-16')).toEqual([
      '2026-12-16',
      '2026-12-15',
      '2026-12-14',
      '2026-12-13',
      '2026-12-12',
      '2026-12-11',
      '2026-12-10',
      '2026-12-09',
    ]);
  });
});
