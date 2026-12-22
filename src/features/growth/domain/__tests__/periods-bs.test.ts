import { yearRange } from '@/lib/calendar/month';

import { periodFor } from '../progress';

describe('goal periods and years in BS', () => {
  it('dates a month or year goal in its calendar', () => {
    expect(periodFor('month', '2026-12-16', 'bs')).toBe('2083-09');
    expect(periodFor('year', '2026-12-16', 'bs')).toBe('2083');
    expect(periodFor('month', '2026-12-16')).toBe('2026-12');
    expect(periodFor('long', '2026-12-16', 'bs')).toBeNull();
  });

  it('knows the AD days of a BS year', () => {
    expect(yearRange(2083, 'bs')).toEqual({ from: '2026-04-14', to: '2027-04-13' });
    expect(yearRange(2026, 'ad')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(yearRange(2091, 'bs')).toBeNull();
  });
});
