import {
  isValidAnnualDay,
  latestPastYear,
  nextOccurrence,
  occurrenceIn,
  startingAnnualDate,
  upcoming,
  yearsAt,
} from '../annual';
import { annualLabel } from '../labels';
import { annualDateSchema, isAfter } from '../schema';

const today = '2026-12-16'; // Poush 1, 2083

describe('yearly dates in the Nepali calendar', () => {
  it('come round on their Nepali day', () => {
    expect(nextOccurrence({ calendar: 'bs', month: 9, day: 10 }, today)).toBe('2026-12-25');
    // Today counts all day.
    expect(nextOccurrence({ calendar: 'bs', month: 9, day: 1 }, today)).toBe('2026-12-16');
    // Already past this BS year: next year's Kartik 15.
    expect(nextOccurrence({ calendar: 'bs', month: 7, day: 15 }, today)).toBe('2027-10-31');
    // Across the BS new year: from Chaitra into Baisakh.
    expect(nextOccurrence({ calendar: 'bs', month: 1, day: 5 }, '2027-03-20')).toBe('2027-04-18');
  });

  it('fall on the month’s last day when it’s short that year', () => {
    // Asar has 31 days in 2081 and 32 in 2083.
    expect(occurrenceIn({ calendar: 'bs', month: 3, day: 32 }, 2081)).toBe('2024-07-15');
    expect(occurrenceIn({ calendar: 'bs', month: 3, day: 32 }, 2083)).toBe('2026-07-16');
    expect(occurrenceIn({ calendar: 'bs', month: 3, day: 1 }, 2091)).toBeNull();
  });

  it('count years in BS', () => {
    expect(yearsAt(2050, '2027-03-15', 'bs')).toBe(33); // Chaitra 1, 2083
    expect(yearsAt(2050, '2027-04-14', 'bs')).toBe(34); // Baisakh 1, 2084
    const [next] = upcoming(
      [{ name: 'Asha', calendar: 'bs' as const, month: 9, day: 10, year: 2050 }],
      today,
    );
    expect(next).toMatchObject({ on: '2026-12-25', inDays: 9, years: 33 });
  });

  it('pick a past BS year when the year becomes known', () => {
    expect(latestPastYear({ calendar: 'bs', month: 9, day: 10 }, today)).toBe(2082);
    expect(latestPastYear({ calendar: 'bs', month: 3, day: 32 }, today)).toBe(2083);
    expect(latestPastYear({ calendar: 'bs', month: 3, day: 32 }, '2026-07-01')).toBe(2082);
  });

  it('allow day 32 in BS only, and check it against a known year', () => {
    expect(isValidAnnualDay(3, 32, 'bs')).toBe(true);
    expect(isValidAnnualDay(3, 33, 'bs')).toBe(false);
    expect(isValidAnnualDay(3, 32)).toBe(false);
    expect(
      annualDateSchema.safeParse({ calendar: 'bs', month: 3, day: 32, year: 2083 }).success,
    ).toBe(true);
    expect(
      annualDateSchema.safeParse({ calendar: 'bs', month: 3, day: 32, year: 2081 }).success,
    ).toBe(false);
    expect(
      annualDateSchema.safeParse({ calendar: 'bs', month: 1, day: 1, year: 1999 }).success,
    ).toBe(false);
    expect(annualDateSchema.parse({ month: 3, day: 14 })).toMatchObject({ calendar: 'ad' });
    expect(isAfter({ calendar: 'bs', month: 9, day: 10, year: 2083 }, today)).toBe(true);
    expect(isAfter({ calendar: 'bs', month: 9, day: 1, year: 2083 }, today)).toBe(false);
  });

  it('read and start in the owner’s calendar', () => {
    expect(annualLabel(9, 10, null, 'bs')).toBe('10 Poush');
    expect(annualLabel(9, 10, 2050, 'bs')).toBe('Poush 10, 2050');
    expect(startingAnnualDate('bs', today)).toEqual({
      calendar: 'bs',
      month: 9,
      day: 1,
      year: null,
    });
    expect(startingAnnualDate('ad', today)).toEqual({
      calendar: 'ad',
      month: 12,
      day: 1,
      year: null,
    });
  });
});
