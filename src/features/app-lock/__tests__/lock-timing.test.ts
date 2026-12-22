import { LOCK_AFTER_MS, shouldLock } from '../lock-timing';

describe('shouldLock', () => {
  const t0 = Date.UTC(2026, 11, 16, 9, 0, 0);

  it('locks after one minute away', () => {
    expect(LOCK_AFTER_MS).toBe(60_000);
  });

  it('does not lock if the app never left the foreground', () => {
    expect(shouldLock(t0, null)).toBe(false);
  });

  it.each([
    [0, false],
    [30_000, false],
    [60_000, false], // exactly a minute is not "more than" a minute
    [60_001, true],
    [10 * 60_000, true],
  ])('away for %i ms → lock: %s', (away, expected) => {
    expect(shouldLock(t0 + away, t0)).toBe(expected);
  });

  it('locks if the clock went backwards', () => {
    expect(shouldLock(t0 - 1, t0)).toBe(true);
  });

  it('accepts a custom delay', () => {
    expect(shouldLock(t0 + 5_001, t0, 5_000)).toBe(true);
  });
});
