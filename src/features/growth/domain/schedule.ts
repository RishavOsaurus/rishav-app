import { addDays, weekday, type LocalDate } from '@/lib/time';

import type { HabitSchedule, Pause } from './types';

/** Monday of the week `day` is in (weeks run Monday to Sunday). */
export function weekStart(day: LocalDate): LocalDate {
  return addDays(day, -((weekday(day) + 6) % 7));
}

/** True if the habit was paused on `day`. */
export function isPaused(pauses: readonly Pause[], day: LocalDate): boolean {
  return pauses.some((p) => day >= p.from && (p.to === null || day < p.to));
}

/** True if the habit is due on `day`. A per-week habit can be done on any day. */
export function isScheduled(schedule: HabitSchedule, day: LocalDate): boolean {
  if (schedule.kind === 'weekdays') return schedule.days.includes(weekday(day));
  return true;
}

export const isDone = (count: number, target: number): boolean => count >= Math.max(1, target);

/** Parses a stored schedule; anything unreadable is treated as every day. */
export function parseSchedule(json: string): HabitSchedule {
  try {
    const value = JSON.parse(json) as HabitSchedule;
    if (value?.kind === 'weekdays' && Array.isArray(value.days)) return value;
    if (value?.kind === 'per_week' && Number.isInteger(value.times)) return value;
  } catch {
    // fall through
  }
  return { kind: 'daily' };
}

/** Parses stored pauses; anything unreadable means no pauses. */
export function parsePauses(json: string): Pause[] {
  try {
    const value = JSON.parse(json) as unknown;
    return Array.isArray(value)
      ? value.filter(
          (p): p is Pause =>
            typeof p?.from === 'string' && (p.to === null || typeof p.to === 'string'),
        )
      : [];
  } catch {
    return [];
  }
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** A short description, e.g. "Every day", "Mon, Wed, Fri", "3 times a week". */
export function scheduleLabel(schedule: HabitSchedule): string {
  if (schedule.kind === 'daily') return 'Every day';
  if (schedule.kind === 'per_week') {
    return schedule.times === 1 ? 'Once a week' : `${schedule.times} times a week`;
  }
  const days = [...schedule.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (days.length === 7) return 'Every day';
  if (days.length === 5 && !days.includes(0) && !days.includes(6)) return 'Weekdays';
  if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
  return days.map((d) => DAY_NAMES[d]).join(', ');
}
