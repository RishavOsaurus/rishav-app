import { weekday } from '@/lib/time';

import {
  dayNumber,
  inMonth,
  monthDays,
  monthGridDays,
  monthOf,
  monthTitle,
  otherSpan,
  shiftMonth,
  spokenDate,
} from '../month';

const poush = { cal: 'bs', year: 2083, month: 9 } as const;
const december = { cal: 'ad', year: 2026, month: 12 } as const;

describe('months in either calendar', () => {
  it('finds the month a day falls in', () => {
    expect(monthOf('2026-12-16', 'bs')).toEqual(poush);
    expect(monthOf('2026-12-16', 'ad')).toEqual(december);
    // Outside the Nepali table it falls back to AD rather than guessing.
    expect(monthOf('2040-01-01', 'bs')).toEqual({ cal: 'ad', year: 2040, month: 1 });
  });

  it('lists a month’s days and a Monday-first six-week grid', () => {
    const days = monthDays(poush);
    expect(days).toHaveLength(30);
    expect(days[0]).toBe('2026-12-16');
    expect(days[29]).toBe('2027-01-14');
    expect(monthDays(december)).toHaveLength(31);

    const grid = monthGridDays(poush);
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe('2026-12-14');
    expect(weekday(grid[0])).toBe(1);
    expect(inMonth('2026-12-16', poush)).toBe(true);
    expect(inMonth('2026-12-15', poush)).toBe(false);
    expect(monthGridDays({ cal: 'bs', year: 2091, month: 1 })).toEqual([]);
  });

  it('steps months, stopping at the end of the Nepali table', () => {
    expect(shiftMonth({ cal: 'bs', year: 2083, month: 12 }, 1)).toEqual({
      cal: 'bs',
      year: 2084,
      month: 1,
    });
    expect(shiftMonth({ cal: 'bs', year: 2000, month: 1 }, -1)).toBeNull();
    expect(shiftMonth({ cal: 'bs', year: 2090, month: 12 }, 1)).toBeNull();
    expect(shiftMonth(december, 1)).toEqual({ cal: 'ad', year: 2027, month: 1 });
  });

  it('names months and their span in the other calendar', () => {
    expect(monthTitle(poush)).toBe('Poush 2083');
    expect(monthTitle(december)).toBe('December 2026');
    expect(otherSpan(poush)).toBe('Dec 2026 – Jan 2027');
    expect(otherSpan(december)).toBe('Mangsir – Poush 2083');
  });

  it('numbers and reads days in both calendars', () => {
    expect(dayNumber('2026-12-16', 'bs')).toBe(1);
    expect(dayNumber('2026-12-16', 'ad')).toBe(16);
    expect(spokenDate('2026-12-16', 'bs')).toBe('Wednesday 1 Poush 2083, 16 December 2026');
    expect(spokenDate('2026-12-16', 'ad')).toBe('Wednesday 16 December 2026, 1 Poush 2083');
    expect(spokenDate('2040-01-01', 'bs')).toBe('Sunday 1 January 2040');
  });
});
