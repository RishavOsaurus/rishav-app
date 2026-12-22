import { goalProgress, goalProgressLabel, periodFor, resolutionProgress } from '../progress';

const goal = (target_count: number | null, current_count = 0, unit: string | null = null) => ({
  target_count,
  current_count,
  unit,
});

describe('goalProgress', () => {
  it('uses milestones, the number, or the average of both', () => {
    expect(goalProgress(goal(null), { done: 1, total: 4 })).toBe(0.25);
    expect(goalProgress(goal(12, 3), { done: 0, total: 0 })).toBe(0.25);
    expect(goalProgress(goal(10, 10), { done: 0, total: 2 })).toBe(0.5);
  });

  it('caps the number at the target, never goes below 0, and is null with nothing to measure', () => {
    expect(goalProgress(goal(5, 9), { done: 0, total: 0 })).toBe(1);
    expect(goalProgress(goal(5, -2), { done: 0, total: 0 })).toBe(0);
    expect(goalProgress(goal(null), { done: 0, total: 0 })).toBeNull();
  });

  it('labels progress in words', () => {
    expect(goalProgressLabel(goal(12, 3, 'books'), { done: 2, total: 5 })).toBe(
      '3 of 12 books · 2 of 5 steps',
    );
    expect(goalProgressLabel(goal(null), { done: 1, total: 1 })).toBe('1 of 1 step');
    expect(goalProgressLabel(goal(null), { done: 0, total: 0 })).toBeNull();
  });
});

describe('resolutionProgress', () => {
  it('averages the goal with the habits’ average rate', () => {
    expect(resolutionProgress(0.5, [1, 0.5])).toBeCloseTo(0.625);
    expect(resolutionProgress(null, [0.4, null])).toBeCloseTo(0.4);
    expect(resolutionProgress(0.2, [])).toBe(0.2);
    expect(resolutionProgress(null, [null])).toBeNull();
  });
});

describe('periodFor', () => {
  it('stores the month, the year, or nothing', () => {
    expect(periodFor('month', '2026-12-16')).toBe('2026-12');
    expect(periodFor('year', '2026-12-16')).toBe('2026');
    expect(periodFor('long', '2026-12-16')).toBeNull();
  });
});
