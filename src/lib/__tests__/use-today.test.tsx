import { act, renderHook } from '@testing-library/react-native';

import { msUntilMidnight, useToday } from '../use-today';

describe('msUntilMidnight', () => {
  it('counts to just after the next local midnight', () => {
    expect(msUntilMidnight(new Date(2026, 11, 16, 23, 59, 0))).toBe(61_000);
    expect(msUntilMidnight(new Date(2026, 11, 31, 12, 0, 0))).toBe(12 * 3_600_000 + 1_000);
  });
});

describe('useToday', () => {
  afterEach(() => jest.useRealTimers());

  it('moves to the new day at midnight while the app stays open', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 16, 23, 59, 30) });
    const { result } = await renderHook(() => useToday());
    expect(result.current).toBe('2026-12-16');
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe('2026-12-17');
  });
});
