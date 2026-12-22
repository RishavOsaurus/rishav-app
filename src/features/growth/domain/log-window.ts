import { addDays, daysBetween, type LocalDate } from '@/lib/time';

/** How many days back a habit can still be ticked (forgot yesterday). */
export const LOG_DAYS_BACK = 7;

/** True if `day` can be ticked or un-ticked: today or up to 7 days back, never the future. */
export function canLog(day: LocalDate, today: LocalDate): boolean {
  const back = daysBetween(day, today);
  return back >= 0 && back <= LOG_DAYS_BACK;
}

/** Today and the 7 days before it, newest first. */
export function loggableDays(today: LocalDate): LocalDate[] {
  return Array.from({ length: LOG_DAYS_BACK + 1 }, (_, i) => addDays(today, -i));
}
