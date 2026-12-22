import { isValidAnnualDay, nextOccurrence, onYear, upcoming, yearsAt } from '../annual';

describe('annual dates', () => {
  it.each([
    // [month, day, today, next]
    [3, 14, '2026-12-16', '2027-03-14'],
    [12, 16, '2026-12-16', '2026-12-16'], // today counts
    [12, 17, '2026-12-16', '2026-12-17'],
    [12, 15, '2026-12-16', '2027-12-15'], // yesterday → next year
    [1, 1, '2026-12-31', '2027-01-01'], // year end
    [2, 29, '2026-12-16', '2027-02-28'], // non-leap year
    [2, 29, '2027-03-01', '2028-02-29'], // leap year
    [2, 29, '2027-02-28', '2027-02-28'],
  ])('%i/%i after %s is %s', (month, day, today, next) => {
    expect(nextOccurrence({ month, day }, today)).toBe(next);
  });

  it('puts 29 February on the 28th in non-leap years', () => {
    expect(onYear({ month: 2, day: 29 }, 2026)).toBe('2026-02-28');
    expect(onYear({ month: 2, day: 29 }, 2028)).toBe('2028-02-29');
  });

  it('counts the years on the occurrence, only when the year is known', () => {
    expect(yearsAt(1996, '2027-03-14')).toBe(31);
    expect(yearsAt(null, '2027-03-14')).toBeNull();
    expect(yearsAt(2027, '2027-03-14')).toBeNull();
  });

  it.each([
    [2, 29, true],
    [2, 30, false],
    [4, 31, false],
    [12, 31, true],
    [13, 1, false],
    [0, 1, false],
  ])('day %i/%i valid: %s', (month, day, ok) => {
    expect(isValidAnnualDay(month, day)).toBe(ok);
  });

  it('lists upcoming nearest first, ties by name, within the window', () => {
    const dates = [
      { name: 'Zara', month: 12, day: 20, year: null },
      { name: 'Asha', month: 12, day: 20, year: 1990 },
      { name: 'Mum', month: 12, day: 16, year: 1965 },
      { name: 'Later', month: 3, day: 1, year: null },
    ];
    const list = upcoming(dates, '2026-12-16', 30);
    expect(list.map((u) => [u.item.name, u.inDays, u.years])).toEqual([
      ['Mum', 0, 61],
      ['Asha', 4, 36],
      ['Zara', 4, null],
    ]);
    expect(upcoming(dates, '2026-12-16')).toHaveLength(4);
  });
});
