import { latestPastYear } from '../annual';

describe('latestPastYear', () => {
  it('is this year when the day has come, otherwise last year', () => {
    expect(latestPastYear({ month: 3, day: 14 }, '2026-12-16')).toBe(2026);
    expect(latestPastYear({ month: 12, day: 16 }, '2026-12-16')).toBe(2026);
    expect(latestPastYear({ month: 12, day: 20 }, '2026-12-16')).toBe(2025);
    expect(latestPastYear({ month: 2, day: 29 }, '2026-12-16')).toBe(2024); // last year with a 29 Feb
  });
});
