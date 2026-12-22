import { adToBs } from '@/lib/calendar/bs';

import { describeRecurrence, nextDue, parseRecurrence } from '../recurrence';
import type { RecurrenceRule } from '../types';

const monthlyBs: RecurrenceRule = { kind: 'monthly', interval: 1, calendar: 'bs' };

describe('repeats that follow Nepali months', () => {
  it('land on the same Nepali day each month', () => {
    // Poush 1 → Magh 1 → Falgun 1, 2083.
    expect(nextDue(monthlyBs, '2026-12-16', '2026-12-16')).toBe('2027-01-15');
    expect(nextDue(monthlyBs, '2027-01-15', '2027-01-15')).toBe('2027-02-13');
  });

  it('use the month’s last day when it’s shorter', () => {
    // Asar 32 → Shrawan 31 (Shrawan 2083 has 31 days) → Bhadra 31.
    expect(nextDue(monthlyBs, '2026-07-16', '2026-07-16')).toBe('2026-08-16');
    expect(nextDue(monthlyBs, '2026-08-16', '2026-08-16')).toBe('2026-09-16');
  });

  it('repeat yearly on the Nepali date', () => {
    const next = nextDue(
      { kind: 'yearly', interval: 1, calendar: 'bs' },
      '2026-12-16',
      '2026-12-16',
    );
    expect(adToBs(next)).toEqual({ year: 2084, month: 9, day: 1 });
  });

  it('are stored, read back and described', () => {
    expect(parseRecurrence(JSON.stringify(monthlyBs))).toEqual(monthlyBs);
    expect(describeRecurrence(monthlyBs)).toBe('Every month (BS)');
    expect(describeRecurrence({ kind: 'monthly', interval: 1 })).toBe('Every month');
    // AD repeats are unchanged.
    expect(nextDue({ kind: 'monthly', interval: 1 }, '2026-12-16', '2026-12-16')).toBe(
      '2027-01-16',
    );
  });
});
