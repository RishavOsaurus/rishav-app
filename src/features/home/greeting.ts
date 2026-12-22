import { formatDate } from '@/lib/calendar/format';
import type { CalendarKind } from '@/lib/calendar/preference';
import { toLocalDate } from '@/lib/time';

/** "Good morning" etc. for the owner's local time. */
export function greetingFor(date: Date): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * e.g. "Tuesday, 15 December" (local time). Built from parts because engines
 * (Node, Hermes) disagree on punctuation in the combined locale format.
 */
export function formatToday(date: Date, cal: CalendarKind = 'ad'): string {
  return formatDate(toLocalDate(date), cal, 'long');
}
