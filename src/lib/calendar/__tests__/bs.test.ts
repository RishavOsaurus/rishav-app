import NepaliDate from 'nepali-date-converter';

import { addDays, parts } from '@/lib/time';

import {
  addBsMonths,
  adToBs,
  BS_FIRST_YEAR,
  BS_LAST_YEAR,
  bsDaysInMonth,
  bsMonthDays,
  bsToAd,
} from '../bs';

describe('BS ↔ AD', () => {
  it.each([
    [2000, '1943-04-14'],
    [2080, '2023-04-14'],
    [2081, '2024-04-13'],
    [2082, '2025-04-14'],
    [2083, '2026-04-14'],
  ])('1 Baisakh %i is %s', (year, ad) => {
    expect(bsToAd({ year, month: 1, day: 1 })).toBe(ad);
    expect(adToBs(ad)).toEqual({ year, month: 1, day: 1 });
  });

  it('knows today: 16 Dec 2026 is Poush 1, 2083', () => {
    expect(adToBs('2026-12-16')).toEqual({ year: 2083, month: 9, day: 1 });
  });

  it('covers 2000 to 2090 BS', () => {
    expect(BS_FIRST_YEAR).toBe(2000);
    expect(BS_LAST_YEAR).toBe(2090);
  });

  it('round-trips every day of the table, first and last day of every month included', () => {
    let day = '1943-04-14';
    let count = 0;
    for (let year = BS_FIRST_YEAR; year <= BS_LAST_YEAR; year++) {
      for (let month = 1; month <= 12; month++) {
        const length = bsDaysInMonth(year, month)!;
        expect(length).toBeGreaterThanOrEqual(29);
        expect(length).toBeLessThanOrEqual(32);
        for (let d = 1; d <= length; d++) {
          // Checks both directions without stopping at the first mismatch's cost.
          if (bsToAd({ year, month, day: d }) !== day) {
            throw new Error(`bsToAd ${year}-${month}-${d} != ${day}`);
          }
          const back = adToBs(day);
          if (!back || back.year !== year || back.month !== month || back.day !== d) {
            throw new Error(`adToBs ${day} != ${year}-${month}-${d}`);
          }
          day = addDays(day, 1);
          count += 1;
        }
      }
    }
    expect(count).toBeGreaterThan(33_000);
  });

  it('agrees with the library on a sample of days', () => {
    for (let i = 0; i < 33_000; i += 97) {
      const ad = addDays('1943-04-14', i);
      const [y, m, d] = parts(ad);
      const bs = new NepaliDate(new Date(y, m - 1, d)).getBS();
      expect(adToBs(ad)).toEqual({ year: bs.year, month: bs.month + 1, day: bs.date });
    }
  });

  it('returns null outside the table or for days that don’t exist', () => {
    expect(adToBs('1943-04-13')).toBeNull();
    expect(adToBs('2040-01-01')).toBeNull();
    expect(bsToAd({ year: 1999, month: 12, day: 1 })).toBeNull();
    expect(bsToAd({ year: 2083, month: 9, day: 31 })).toBeNull(); // Poush 2083 has 30
    expect(bsToAd({ year: 2083, month: 13, day: 1 })).toBeNull();
    expect(bsDaysInMonth(2091, 1)).toBeNull();
  });

  it('adds months keeping the day, or the month’s last day', () => {
    // Asar 2083 has 32 days, Shrawan 31.
    expect(addBsMonths({ year: 2083, month: 3, day: 32 }, 1)).toEqual({
      year: 2083,
      month: 4,
      day: 31,
    });
    expect(addBsMonths({ year: 2083, month: 4, day: 31 }, 1, 32)).toEqual({
      year: 2083,
      month: 5,
      day: 31,
    });
    expect(addBsMonths({ year: 2083, month: 12, day: 15 }, 1)).toEqual({
      year: 2084,
      month: 1,
      day: 15,
    });
    expect(addBsMonths({ year: 2090, month: 12, day: 1 }, 1)).toBeNull();
  });

  it('lists a month’s days', () => {
    const poush = bsMonthDays(2083, 9);
    expect(poush).toHaveLength(30);
    expect(poush[0]).toBe('2026-12-16');
    expect(bsMonthDays(2091, 1)).toEqual([]);
  });
});
