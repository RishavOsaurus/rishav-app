import { compareTasks, groupToday, groupUpcoming, monthGrid, relativeDayLabel } from '../grouping';
import { progress } from '../progress';

const task = (
  id: string,
  due_date: string | null,
  extra: Partial<{ due_time: string; priority: 0 | 1 | 2 | 3 }> = {},
) => ({
  id,
  due_date,
  due_time: extra.due_time ?? null,
  priority: extra.priority ?? 0,
  position: 0,
  created_at: `2026-12-01T00:00:0${id.length}.000Z`,
});

const today = '2026-12-16';

describe('groupToday', () => {
  it('splits overdue from today and leaves future and undated tasks out', () => {
    const view = groupToday(
      [
        task('late', '2026-12-10'),
        task('now', today),
        task('later', '2026-12-20'),
        task('any', null),
      ],
      today,
    );
    expect(view.overdue.map((t) => t.id)).toEqual(['late']);
    expect(view.today.map((t) => t.id)).toEqual(['now']);
  });

  it('orders by time, timed before all-day, then by priority', () => {
    const view = groupToday(
      [
        task('allday-low', today, { priority: 1 }),
        task('allday-high', today, { priority: 3 }),
        task('9am', today, { due_time: '09:00' }),
        task('7am', today, { due_time: '07:00' }),
      ],
      today,
    );
    expect(view.today.map((t) => t.id)).toEqual(['7am', '9am', 'allday-high', 'allday-low']);
  });
});

describe('groupUpcoming', () => {
  it('groups future tasks by day in date order, with undated tasks as Anytime', () => {
    const view = groupUpcoming(
      [
        task('b', '2026-12-18'),
        task('a', '2026-12-17'),
        task('c', '2026-12-18', { priority: 3 }),
        task('x', null),
        task('t', today),
      ],
      today,
    );
    expect(view.days.map((d) => [d.date, d.tasks.map((t) => t.id)])).toEqual([
      ['2026-12-17', ['a']],
      ['2026-12-18', ['c', 'b']],
    ]);
    expect(view.anytime.map((t) => t.id)).toEqual(['x']);
  });

  it('is empty for no tasks', () => {
    expect(groupUpcoming([], today)).toEqual({ days: [], anytime: [] });
  });
});

describe('compareTasks', () => {
  it('puts dated tasks before undated ones', () => {
    expect(compareTasks(task('a', null), task('b', '2026-12-20'))).toBeGreaterThan(0);
  });
});

describe('relativeDayLabel', () => {
  it.each([
    ['2026-12-16', 'Today'],
    ['2026-12-17', 'Tomorrow'],
    ['2026-12-15', 'Yesterday'],
    ['2026-12-19', 'Saturday'],
    ['2026-12-30', 'Wed 30 Dec'],
    ['2027-01-04', 'Mon 4 Jan 2027'],
    ['2026-12-01', 'Tue 1 Dec'],
  ])('%s → %s', (date, label) => {
    expect(relativeDayLabel(date, today)).toBe(label);
  });
});

describe('monthGrid', () => {
  it('starts on the Monday on or before the 1st and covers six weeks', () => {
    const grid = monthGrid(2026, 12); // 1 Dec 2026 is a Tuesday
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe('2026-11-30');
    expect(grid[1]).toBe('2026-12-01');
    expect(grid[41]).toBe('2027-01-10');
  });

  it('starts on the 1st when the month begins on a Monday', () => {
    expect(monthGrid(2027, 2)[0]).toBe('2027-02-01');
  });
});

describe('progress', () => {
  it.each([
    [0, 0, 0, 'No tasks yet'],
    [1, 4, 0.25, '1 of 4 done'],
    [4, 4, 1, '4 of 4 done'],
    [9, 4, 1, '4 of 4 done'],
  ])('%i of %i', (done, total, ratio, label) => {
    expect(progress(done, total)).toMatchObject({ ratio, label });
  });
});
