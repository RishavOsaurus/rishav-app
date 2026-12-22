import {
  addDays,
  addMonths,
  daysBetween,
  isLocalDate,
  isLocalTime,
  localDateTimeToIso,
  toLocalDate,
  weekday,
} from '../time';

describe('local date helpers', () => {
  it.each([
    ['2026-12-16', true],
    ['2028-02-29', true],
    ['2027-02-29', false],
    ['2026-13-01', false],
    ['2026-1-1', false],
    ['', false],
  ])('isLocalDate(%p) = %p', (value, ok) => {
    expect(isLocalDate(value)).toBe(ok);
  });

  it.each([
    ['00:00', true],
    ['23:59', true],
    ['24:00', false],
    ['9:00', false],
  ])('isLocalTime(%p) = %p', (value, ok) => {
    expect(isLocalTime(value)).toBe(ok);
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('adds months with month-end clamping and an anchor day', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2027-02-28', 1, 31)).toBe('2027-03-31');
    expect(addMonths('2026-12-15', -12)).toBe('2025-12-15');
  });

  it('knows weekdays and day differences', () => {
    expect(weekday('2026-12-16')).toBe(3); // Wednesday
    expect(daysBetween('2026-12-16', '2027-01-01')).toBe(16);
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2);
  });

  it('round-trips a local date and time through UTC on this machine', () => {
    const iso = localDateTimeToIso('2026-12-16', '09:30');
    const back = new Date(iso);
    expect(toLocalDate(back)).toBe('2026-12-16');
    expect([back.getHours(), back.getMinutes()]).toEqual([9, 30]);
  });
});
