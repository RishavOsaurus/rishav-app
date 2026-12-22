import { formatDate } from '@/lib/calendar/format';
import type { CalendarKind } from '@/lib/calendar/preference';
import { addDays, weekday, type LocalDate } from '@/lib/time';

import { isDone, isPaused, isScheduled, weekStart } from './schedule';
import { weekResult } from './streaks';
import type { DayCounts, HabitRules } from './types';

const countOn = (logs: DayCounts, day: LocalDate) => logs.get(day) ?? 0;

/**
 * How often the habit was done between `from` and `to` (inclusive, capped at
 * today), from 0 to 1, or null when there was nothing to do yet.
 *
 * Daily and weekday habits: done days / due days. Today only counts once it's
 * done. Per-week habits: each week scores min(done, number) / number, over
 * the weeks whose Monday falls in the range and that count (see weekResult).
 */
export function completionRate(
  rules: HabitRules,
  logs: DayCounts,
  from: LocalDate,
  to: LocalDate,
  today: LocalDate,
): number | null {
  const end = to < today ? to : today;
  const start = from > rules.start ? from : rules.start;
  if (start > end) return null;

  if (rules.schedule.kind === 'per_week') {
    const times = rules.schedule.times;
    let total = 0;
    let weeks = 0;
    let monday = weekStart(start);
    if (monday < start && monday < from) monday = addDays(monday, 7);
    for (; monday <= end; monday = addDays(monday, 7)) {
      const result = weekResult(rules, times, logs, monday, today);
      if (result === 'skip') continue;
      let done = 0;
      for (let i = 0; i < 7; i++) {
        const day = addDays(monday, i);
        if (day <= today && isDone(countOn(logs, day), rules.target)) done += 1;
      }
      total += Math.min(done, times) / times;
      weeks += 1;
    }
    return weeks === 0 ? null : total / weeks;
  }

  let due = 0;
  let done = 0;
  for (let day = start; day <= end; day = addDays(day, 1)) {
    if (!isScheduled(rules.schedule, day) || isPaused(rules.pauses, day)) continue;
    const finished = isDone(countOn(logs, day), rules.target);
    if (day === today && !finished) continue;
    due += 1;
    if (finished) done += 1;
  }
  return due === 0 ? null : done / due;
}

/** "80%", or "—" when there's nothing to measure yet. */
export const percentLabel = (rate: number | null): string =>
  rate === null ? '—' : `${Math.round(rate * 100)}%`;

export type CellState = 'done' | 'partial' | 'missed' | 'open' | 'off' | 'paused' | 'future';

export type HeatCell = { day: LocalDate; state: CellState; count: number; label: string };

const STATE_WORDS: Record<CellState, string> = {
  done: 'done',
  partial: 'partly done',
  missed: 'missed',
  open: 'not done',
  off: 'not due',
  paused: 'paused',
  future: 'still to come',
};

function dayName(day: LocalDate, cal: CalendarKind): string {
  return formatDate(day, cal, 'weekdayDayMonth');
}

/**
 * The last `weeks` weeks as columns of Monday-to-Sunday cells, oldest first.
 * Each cell carries its state in words for VoiceOver, so the grid never
 * relies on colour alone.
 */
export function heatmap(
  rules: HabitRules,
  logs: DayCounts,
  today: LocalDate,
  weeks = 12,
  cal: CalendarKind = 'ad',
): HeatCell[][] {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  const perWeek = rules.schedule.kind === 'per_week';
  const columns: HeatCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const column: HeatCell[] = [];
    for (let i = 0; i < 7; i++) {
      const day = addDays(first, w * 7 + i);
      const count = countOn(logs, day);
      let state: CellState;
      if (day > today) state = 'future';
      else if (day < rules.start || !isScheduled(rules.schedule, day)) state = 'off';
      else if (isPaused(rules.pauses, day)) state = 'paused';
      else if (isDone(count, rules.target)) state = 'done';
      else if (count > 0) state = 'partial';
      else if (day === today || perWeek) state = 'open';
      else state = 'missed';
      const amount =
        rules.target > 1 && (state === 'done' || state === 'partial')
          ? `, ${count} of ${rules.target}`
          : '';
      column.push({
        day,
        state,
        count,
        label: `${dayName(day, cal)}: ${STATE_WORDS[state]}${amount}`,
      });
    }
    columns.push(column);
  }
  return columns;
}

/** Monday-first single-letter day names for the heatmap's rows. */
export const HEATMAP_ROWS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** True if `day` is a weekend day (used for subtle row styling). */
export const isWeekend = (day: LocalDate): boolean => weekday(day) === 0 || weekday(day) === 6;
