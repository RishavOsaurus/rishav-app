import { bsMonthName, formatDate } from '@/lib/calendar/format';
import type { CalendarKind } from '@/lib/calendar/preference';
import { daysBetween, type LocalDate } from '@/lib/time';

import type { DateKind } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * "14 Mar" or "14 Mar 1990" for an AD date; "1 Poush" or "Poush 1, 2050"
 * for a Nepali (BS) one.
 */
export function annualLabel(
  month: number,
  day: number,
  year: number | null = null,
  calendar: CalendarKind = 'ad',
): string {
  if (calendar === 'bs') {
    const name = bsMonthName(month);
    return year === null ? `${day} ${name}` : `${name} ${day}, ${year}`;
  }
  return `${day} ${MONTHS[month - 1]}${year === null ? '' : ` ${year}`}`;
}

/** "Today", "Tomorrow", or "Sat 20 Dec · in 4 days". */
export function whenLabel(on: LocalDate, today: LocalDate, cal: CalendarKind = 'ad'): string {
  const diff = daysBetween(today, on);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return `${formatDate(on, cal, 'weekdayDayMonth')} · in ${diff} days`;
}

/** What the date is: "Birthday", "Anniversary", or its own name. */
export function dateTitle(kind: DateKind, label: string | null): string {
  if (kind === 'birthday') return 'Birthday';
  if (kind === 'anniversary') return 'Anniversary';
  return label ?? 'Important date';
}

/** "Turns 30" for a birthday, "25 years" for anything else; null without a year. */
export function yearsLabel(kind: DateKind, years: number | null): string | null {
  if (years === null) return null;
  if (kind === 'birthday') return `Turns ${years}`;
  return years === 1 ? '1 year' : `${years} years`;
}

/** The notification line: "Birthday tomorrow · turns 30", "Anniversary today · 25 years". */
export function reminderBody(
  kind: DateKind,
  label: string | null,
  years: number | null,
  dayBefore: boolean,
): string {
  const when = `${dateTitle(kind, label)} ${dayBefore ? 'tomorrow' : 'today'}`;
  const extra = yearsLabel(kind, years);
  return extra ? `${when} · ${extra.charAt(0).toLowerCase()}${extra.slice(1)}` : when;
}
