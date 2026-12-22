import { dueLine, relativeDayLabel } from '@/features/plan/domain/grouping';
import { formatToday } from '@/features/home/greeting';
import { whenLabel } from '@/features/people/domain/labels';

describe('date labels in the Nepali calendar', () => {
  const today = '2026-12-16'; // Poush 1, 2083

  it('keeps Today, Tomorrow and weekday names', () => {
    expect(relativeDayLabel(today, today, 'bs')).toBe('Today');
    expect(relativeDayLabel('2026-12-17', today, 'bs')).toBe('Tomorrow');
    expect(relativeDayLabel('2026-12-18', today, 'bs')).toBe('Friday');
  });

  it('writes other days in BS, with the BS year only when it differs', () => {
    expect(relativeDayLabel('2026-12-24', today, 'bs')).toBe('Thu 9 Poush');
    expect(relativeDayLabel('2027-05-01', today, 'bs')).toBe('Sat 18 Baisakh 2084');
    // The AD year changes on 1 Jan but the BS year doesn't.
    expect(relativeDayLabel('2027-01-08', today, 'bs')).toBe('Fri 24 Poush');
  });

  it('uses BS in reminder text, the Home date and upcoming dates', () => {
    expect(dueLine(today, '09:00', 'bs')).toBe('Due Wed 1 Poush, 09:00');
    expect(formatToday(new Date(2026, 11, 16, 10), 'bs')).toBe('Wednesday, 1 Poush');
    expect(whenLabel('2026-12-20', today, 'bs')).toBe('Sun 5 Poush · in 4 days');
  });

  it('leaves AD labels as they were', () => {
    expect(relativeDayLabel('2026-12-24', today)).toBe('Thu 24 Dec');
    expect(dueLine(today, null)).toBe('Due Wed 16 Dec');
    expect(formatToday(new Date(2026, 11, 16, 10))).toBe('Wednesday, 16 December');
  });
});
