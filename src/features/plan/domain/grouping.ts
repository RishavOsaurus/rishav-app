import { formatDate, weekdayLong, yearOf } from '@/lib/calendar/format';
import type { CalendarKind } from '@/lib/calendar/preference';
import { addDays, daysBetween, type LocalDate } from '@/lib/time';

import type { TaskRow } from './types';

type Sortable = Pick<TaskRow, 'due_date' | 'due_time' | 'priority' | 'position' | 'created_at'>;

/** Earlier time first (all-day tasks after timed ones), then higher priority, then manual order. */
export function compareTasks(a: Sortable, b: Sortable): number {
  if (a.due_date !== b.due_date) return (a.due_date ?? '9999') < (b.due_date ?? '9999') ? -1 : 1;
  if (a.due_time !== b.due_time) {
    if (a.due_time === null) return 1;
    if (b.due_time === null) return -1;
    return a.due_time < b.due_time ? -1 : 1;
  }
  if (a.priority !== b.priority) return b.priority - a.priority;
  if (a.position !== b.position) return a.position - b.position;
  return a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0;
}

export type TodayView<T> = { overdue: T[]; today: T[] };

/** Open tasks for the Today view: overdue (any earlier date) and due today. */
export function groupToday<T extends Sortable>(
  tasks: readonly T[],
  today: LocalDate,
): TodayView<T> {
  const overdue = tasks.filter((t) => t.due_date !== null && t.due_date < today).sort(compareTasks);
  const due = tasks.filter((t) => t.due_date === today).sort(compareTasks);
  return { overdue, today: due };
}

export type DayGroup<T> = { date: LocalDate; tasks: T[] };
export type UpcomingView<T> = { days: DayGroup<T>[]; anytime: T[] };

/** Future open tasks grouped by day (from tomorrow), plus undated tasks as "Anytime". */
export function groupUpcoming<T extends Sortable>(
  tasks: readonly T[],
  today: LocalDate,
): UpcomingView<T> {
  const byDay = new Map<LocalDate, T[]>();
  for (const task of tasks) {
    if (task.due_date === null || task.due_date <= today) continue;
    byDay.set(task.due_date, [...(byDay.get(task.due_date) ?? []), task]);
  }
  const days = [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, list]) => ({ date, tasks: list.sort(compareTasks) }));
  const anytime = tasks.filter((t) => t.due_date === null).sort(compareTasks);
  return { days, anytime };
}

/** "Today", "Tomorrow", "Yesterday", "Wednesday", or "Wed 7 Jan" further out. */
/**
 * The text under a reminder's title. Absolute ("Fri 20 Dec"), because it's
 * written when the reminder is scheduled, maybe days before it shows.
 */
export function dueLine(
  date: LocalDate | null,
  time: string | null,
  cal: CalendarKind = 'ad',
): string {
  if (!date) return 'Reminder';
  return `Due ${formatDate(date, cal, 'weekdayDayMonth')}${time ? `, ${time}` : ''}`;
}

export function relativeDayLabel(
  date: LocalDate,
  today: LocalDate,
  cal: CalendarKind = 'ad',
): string {
  const diff = daysBetween(today, date);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return weekdayLong(date);
  const sameYear = yearOf(date, cal) === yearOf(today, cal);
  return sameYear
    ? formatDate(date, cal, 'weekdayDayMonth')
    : `${formatDate(date, cal, 'weekdayDayMonth')} ${yearOf(date, cal)}`;
}

/** The six-week grid (Monday first) a month calendar shows, as local dates. */
export function monthGrid(year: number, month: number): LocalDate[] {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const [fy, fm, fd] = [year, month, 1];
  const dow = new Date(Date.UTC(fy, fm - 1, fd)).getUTCDay(); // 0 = Sun
  const start = addDays(first, -((dow + 6) % 7)); // back to Monday
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}
