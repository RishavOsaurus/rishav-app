import { describeRecurrence, nextDue, parseRecurrence } from '../recurrence';

describe('nextDue', () => {
  const today = '2026-12-16'; // a Wednesday

  it.each([
    ['daily', { kind: 'daily', interval: 1 }, '2026-12-16', '2026-12-17'],
    ['every 3 days', { kind: 'daily', interval: 3 }, '2026-12-16', '2026-12-19'],
    ['monthly', { kind: 'monthly', interval: 1 }, '2026-12-16', '2027-01-16'],
    ['yearly', { kind: 'yearly', interval: 1 }, '2026-12-16', '2027-12-16'],
    ['across a year end', { kind: 'daily', interval: 1 }, '2026-12-31', '2027-01-01'],
  ] as const)('%s', (_label, rule, due, expected) => {
    expect(nextDue(rule, due, due < today ? today : due)).toBe(expected);
  });

  it('never lands in the past when completed late', () => {
    // Due 1 Dec, completed on 16 Dec: next daily occurrence is today, not 2 Dec.
    expect(nextDue({ kind: 'daily', interval: 1 }, '2026-12-01', today)).toBe('2026-12-16');
    expect(nextDue({ kind: 'daily', interval: 7 }, '2026-12-01', today)).toBe('2026-12-22');
    expect(nextDue({ kind: 'monthly', interval: 1 }, '2026-10-05', today)).toBe('2027-01-05');
  });

  it('clamps month-end dates and keeps the original day afterwards', () => {
    const rule = { kind: 'monthly', interval: 1 } as const;
    expect(nextDue(rule, '2027-01-31', '2027-01-31')).toBe('2027-02-28');
    expect(nextDue(rule, '2028-01-31', '2028-01-31')).toBe('2028-02-29'); // leap year
    expect(nextDue(rule, '2027-03-31', '2027-03-31')).toBe('2027-04-30');
  });

  it('handles 29 February yearly', () => {
    expect(nextDue({ kind: 'yearly', interval: 1 }, '2028-02-29', '2028-02-29')).toBe('2029-02-28');
  });

  it('moves weekly to the next chosen weekday', () => {
    const monThu = { kind: 'weekly', interval: 1, weekdays: [1, 4] } as const;
    expect(nextDue(monThu, '2026-12-14', '2026-12-14')).toBe('2026-12-17'); // Mon → Thu
    expect(nextDue(monThu, '2026-12-17', '2026-12-17')).toBe('2026-12-21'); // Thu → next Mon
  });

  it('skips weeks for "every 2 weeks"', () => {
    const rule = { kind: 'weekly', interval: 2, weekdays: [1] } as const;
    expect(nextDue(rule, '2026-12-14', '2026-12-14')).toBe('2026-12-28');
  });

  it('is unaffected by daylight-saving changes (dates only)', () => {
    // Europe/US DST shifts happen late March; date maths stays whole days.
    expect(nextDue({ kind: 'daily', interval: 1 }, '2027-03-27', '2027-03-27')).toBe('2027-03-28');
    expect(nextDue({ kind: 'daily', interval: 1 }, '2027-03-28', '2027-03-28')).toBe('2027-03-29');
  });
});

describe('parseRecurrence', () => {
  it('reads a stored rule', () => {
    expect(parseRecurrence('{"kind":"daily","interval":2}')).toEqual({
      kind: 'daily',
      interval: 2,
    });
  });

  it.each([
    null,
    '',
    'not json',
    '{"kind":"hourly","interval":1}',
    '{"kind":"weekly","interval":1,"weekdays":[]}',
  ])('treats %p as not repeating', (value) => {
    expect(parseRecurrence(value)).toBeNull();
  });
});

describe('describeRecurrence', () => {
  it.each([
    [{ kind: 'daily', interval: 1 }, 'Every day'],
    [{ kind: 'daily', interval: 3 }, 'Every 3 days'],
    [{ kind: 'weekly', interval: 2, weekdays: [4, 1] }, 'Every 2 weeks on Mon, Thu'],
    [{ kind: 'monthly', interval: 1 }, 'Every month'],
    [{ kind: 'yearly', interval: 1 }, 'Every year'],
  ] as const)('%j → %s', (rule, label) => {
    expect(describeRecurrence(rule)).toBe(label);
  });
});
