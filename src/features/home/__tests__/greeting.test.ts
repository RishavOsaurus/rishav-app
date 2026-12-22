import { formatToday, greetingFor } from '../greeting';

const at = (hour: number, minute = 0) => new Date(2026, 11, 15, hour, minute);

describe('greetingFor', () => {
  it.each([
    [5, 'Good morning'],
    [11, 'Good morning'],
    [12, 'Good afternoon'],
    [16, 'Good afternoon'],
    [17, 'Good evening'],
    [23, 'Good evening'],
    [0, 'Good evening'],
    [4, 'Good evening'],
  ])('at %i:00 says "%s"', (hour, expected) => {
    expect(greetingFor(at(hour))).toBe(expected);
  });

  it('switches exactly on the boundary minute', () => {
    expect(greetingFor(at(11, 59))).toBe('Good morning');
    expect(greetingFor(at(4, 59))).toBe('Good evening');
  });
});

describe('formatToday', () => {
  it('shows weekday, day and month', () => {
    expect(formatToday(new Date(2026, 11, 15))).toBe('Tuesday, 15 December');
  });
});
