import { formatDate, yearOf } from '../format';

describe('formatDate', () => {
  it.each([
    ['weekdayDayMonth', 'Wed 16 Dec', 'Wed 1 Poush'],
    ['dayMonth', '16 Dec', '1 Poush'],
    ['dayMonthYear', '16 Dec 2026', 'Poush 1, 2083'],
    ['monthYear', 'December 2026', 'Poush 2083'],
    ['long', 'Wednesday, 16 December', 'Wednesday, 1 Poush'],
  ] as const)('%s', (style, ad, bs) => {
    expect(formatDate('2026-12-16', 'ad', style)).toBe(ad);
    expect(formatDate('2026-12-16', 'bs', style)).toBe(bs);
  });

  it('falls back to AD outside the Nepali table', () => {
    expect(formatDate('2040-01-01', 'bs', 'dayMonthYear')).toBe('1 Jan 2040');
  });

  it('gives the year in either calendar', () => {
    expect(yearOf('2026-12-16', 'ad')).toBe(2026);
    expect(yearOf('2026-12-16', 'bs')).toBe(2083);
    expect(yearOf('2026-04-13', 'bs')).toBe(2082);
  });
});
