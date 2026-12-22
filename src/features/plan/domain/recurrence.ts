import { addBsMonths, adToBs, bsToAd } from '@/lib/calendar/bs';
import { addDays, addMonths, daysBetween, parts, weekday, type LocalDate } from '@/lib/time';

import type { RecurrenceRule } from './types';
import { recurrenceSchema } from './schema';

/** Reads a stored rule; anything malformed counts as "doesn't repeat". */
export function parseRecurrence(json: string | null): RecurrenceRule | null {
  if (!json) return null;
  try {
    const result = recurrenceSchema.safeParse(JSON.parse(json));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

const usesBs = (rule: RecurrenceRule) =>
  (rule.kind === 'monthly' || rule.kind === 'yearly') && rule.calendar === 'bs';

/**
 * Whole months forward in the Nepali calendar, keeping the Nepali anchor day
 * (or the month's last day). Past the end of the Nepali table it falls back
 * to AD months rather than stopping.
 */
function addMonthsBs(date: LocalDate, months: number, anchorDay: number): LocalDate {
  const bs = adToBs(date);
  const next = bs ? addBsMonths(bs, months, anchorDay) : null;
  return (next && bsToAd(next)) ?? addMonths(date, months);
}

/** One step forward from `date` following the rule. */
function step(rule: RecurrenceRule, date: LocalDate, anchorDay: number): LocalDate {
  switch (rule.kind) {
    case 'daily':
      return addDays(date, rule.interval);
    case 'monthly':
      return usesBs(rule)
        ? addMonthsBs(date, rule.interval, anchorDay)
        : addMonths(date, rule.interval, anchorDay);
    case 'yearly':
      return usesBs(rule)
        ? addMonthsBs(date, 12 * rule.interval, anchorDay)
        : addMonths(date, 12 * rule.interval, anchorDay);
    case 'weekly': {
      const days = [...new Set(rule.weekdays)].sort((a, b) => a - b);
      const today = weekday(date);
      const later = days.find((d) => d > today);
      // Another chosen weekday later this week, otherwise the first one N weeks on.
      if (later !== undefined) return addDays(date, later - today);
      return addDays(date, 7 * rule.interval - today + days[0]);
    }
  }
}

/**
 * The next due date after completing an occurrence due on `currentDue`.
 * Never lands in the past: it keeps stepping until the date is after `currentDue`
 * and on or after `today`. Month-end dates keep their intent (31st → last day).
 */
export function nextDue(rule: RecurrenceRule, currentDue: LocalDate, today: LocalDate): LocalDate {
  const anchorDay = (usesBs(rule) ? adToBs(currentDue)?.day : null) ?? parts(currentDue)[2];
  let next = step(rule, currentDue, anchorDay);
  // Guard against a malformed rule looping forever (e.g. no weekdays): ~100 years of daily steps.
  for (let i = 0; daysBetween(next, today) > 0 && i < 40_000; i++) {
    next = step(rule, next, anchorDay);
  }
  return next;
}

/** "Every day", "Every 2 weeks on Mon, Thu", … for labels and VoiceOver. */
export function describeRecurrence(rule: RecurrenceRule): string {
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const unit = { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' }[rule.kind];
  const every = rule.interval === 1 ? `Every ${unit}` : `Every ${rule.interval} ${unit}s`;
  if (rule.kind !== 'weekly') return usesBs(rule) ? `${every} (BS)` : every;
  const days = [...new Set(rule.weekdays)].sort((a, b) => a - b);
  return `${every} on ${days.map((d) => names[d]).join(', ')}`;
}
