import { addDays, type LocalDate } from '@/lib/time';

import { isDone, isPaused, isScheduled, weekStart } from './schedule';
import type { DayCounts, HabitRules } from './types';

export type HabitToday = {
  /** Due today (or, for a per-week habit, this week still needs more). */
  due: boolean;
  paused: boolean;
  count: number;
  done: boolean;
  /** Per-week habits: days done this week. */
  weekDone: number;
};

/** Where a habit stands today, for lists and Home. */
export function habitToday(rules: HabitRules, logs: DayCounts, today: LocalDate): HabitToday {
  const count = logs.get(today) ?? 0;
  const done = isDone(count, rules.target);
  const paused = isPaused(rules.pauses, today);
  let weekDone = 0;
  const monday = weekStart(today);
  for (let i = 0; i < 7; i++) {
    const day = addDays(monday, i);
    if (day <= today && isDone(logs.get(day) ?? 0, rules.target)) weekDone += 1;
  }
  const due =
    !paused &&
    (rules.schedule.kind === 'per_week'
      ? done || weekDone < rules.schedule.times
      : isScheduled(rules.schedule, today));
  return { due, paused, count, done, weekDone };
}
