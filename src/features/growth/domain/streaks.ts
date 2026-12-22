import { addDays, type LocalDate } from '@/lib/time';

import { isDone, isPaused, isScheduled, weekStart } from './schedule';
import type { DayCounts, HabitRules } from './types';

export type Streak = { current: number; best: number; unit: 'days' | 'weeks' };

const countOn = (logs: DayCounts, day: LocalDate) => logs.get(day) ?? 0;

/**
 * A habit's current and best streak.
 *
 * Daily and weekday habits count scheduled days in a row that were done;
 * per-week habits count weeks in a row that reached their number. Today (or
 * this week) never breaks a streak while it's still going on, and days the
 * habit wasn't due, was paused, or didn't exist yet neither count nor break it.
 */
export function streaks(rules: HabitRules, logs: DayCounts, today: LocalDate): Streak {
  return rules.schedule.kind === 'per_week'
    ? weekStreaks(rules, rules.schedule.times, logs, today)
    : dayStreaks(rules, logs, today);
}

function dayStreaks(rules: HabitRules, logs: DayCounts, today: LocalDate): Streak {
  let run = 0;
  let best = 0;
  for (let day = rules.start; day <= today; day = addDays(day, 1)) {
    if (!isScheduled(rules.schedule, day) || isPaused(rules.pauses, day)) continue;
    if (isDone(countOn(logs, day), rules.target)) {
      run += 1;
      best = Math.max(best, run);
    } else if (day !== today) {
      run = 0;
    }
  }
  return { current: run, best, unit: 'days' };
}

type WeekResult = 'met' | 'missed' | 'skip';

/** How a week went: met its number, missed it, or doesn't count either way. */
export function weekResult(
  rules: HabitRules,
  times: number,
  logs: DayCounts,
  monday: LocalDate,
  today: LocalDate,
): WeekResult {
  let done = 0;
  let paused = false;
  let beforeStart = false;
  for (let i = 0; i < 7; i++) {
    const day = addDays(monday, i);
    if (day > today) break;
    if (day < rules.start) beforeStart = true;
    else if (isPaused(rules.pauses, day)) paused = true;
    else if (isDone(countOn(logs, day), rules.target)) done += 1;
  }
  if (done >= times) return 'met';
  // This week is still going; a week cut short by a pause or by the habit's start doesn't count against it.
  if (monday === weekStart(today) || paused || beforeStart) return 'skip';
  return 'missed';
}

function weekStreaks(rules: HabitRules, times: number, logs: DayCounts, today: LocalDate): Streak {
  let run = 0;
  let best = 0;
  for (let monday = weekStart(rules.start); monday <= today; monday = addDays(monday, 7)) {
    const result = weekResult(rules, times, logs, monday, today);
    if (result === 'met') {
      run += 1;
      best = Math.max(best, run);
    } else if (result === 'missed') {
      run = 0;
    }
  }
  return { current: run, best, unit: 'weeks' };
}

/** "5-day streak", "1-week streak", or "No streak yet". */
export function streakLabel(count: number, unit: 'days' | 'weeks'): string {
  if (count === 0) return 'No streak yet';
  return `${count}-${unit === 'days' ? 'day' : 'week'} streak`;
}
