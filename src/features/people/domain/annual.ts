import { adToBs, BS_FIRST_YEAR, bsDaysInMonth, bsToAd } from '@/lib/calendar/bs';
import { yearOf } from '@/lib/calendar/format';
import type { CalendarKind } from '@/lib/calendar/preference';
import { daysBetween, daysInMonth, fromParts, parts, type LocalDate } from '@/lib/time';

import type { AnnualDate } from './types';

/** month/day in the date's own calendar; AD when not said. */
type YearlyDay = Pick<AnnualDate, 'month' | 'day'> & { calendar?: CalendarKind };

/**
 * The day a yearly date falls on in a given year. 29 February falls on
 * 28 February in years without one.
 */
export function onYear(date: Pick<AnnualDate, 'month' | 'day'>, year: number): LocalDate {
  return fromParts(year, date.month, Math.min(date.day, daysInMonth(year, date.month)));
}

/**
 * The AD day a yearly date falls on in a year of its own calendar. A BS day the
 * month doesn't have that year (32 Asar in a 31-day Asar) falls on the month's
 * last day. Null past the end of the Nepali table.
 */
export function occurrenceIn(date: YearlyDay, year: number): LocalDate | null {
  if (date.calendar !== 'bs') return onYear(date, year);
  const length = bsDaysInMonth(year, date.month);
  if (length === null) return null;
  return bsToAd({ year, month: date.month, day: Math.min(date.day, length) });
}

/** The next time a yearly date comes round. Today counts all day. Null past the Nepali table. */
export function nextOccurrence(date: YearlyDay, today: LocalDate): LocalDate | null {
  const year = yearOf(today, date.calendar ?? 'ad');
  const thisYear = occurrenceIn(date, year);
  if (thisYear !== null && thisYear >= today) return thisYear;
  return occurrenceIn(date, year + 1);
}

/**
 * The age someone turns, or how many years an anniversary marks, on that
 * occurrence, counted in the date's calendar. Null when the year isn't known
 * (or is the occurrence's own year).
 */
export function yearsAt(
  year: number | null,
  occurrence: LocalDate,
  calendar: CalendarKind = 'ad',
): number | null {
  if (year === null) return null;
  const years = yearOf(occurrence, calendar) - year;
  return years > 0 ? years : null;
}

/**
 * A day is valid for its month; 29 February is allowed (it may be in an
 * unknown leap year). BS months run up to 32 days in some years.
 */
export function isValidAnnualDay(
  month: number,
  day: number,
  calendar: CalendarKind = 'ad',
): boolean {
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12) return false;
  if (calendar === 'bs') return day >= 1 && day <= 32;
  return day >= 1 && day <= daysInMonth(2024, month); // 2024 is a leap year
}

/** Whether a BS day exists in that BS year (always true for AD dates; see the schema). */
export function bsDayExists(month: number, day: number, year: number): boolean {
  const length = bsDaysInMonth(year, month);
  return length !== null && day <= length;
}

/**
 * Yearly dates on each day of a range, past or future. A date with a known
 * year doesn't show before that year (nobody has a birthday before being born).
 */
export function datesBetween<T extends AnnualDate & { calendar?: CalendarKind }>(
  dates: readonly T[],
  from: LocalDate,
  to: LocalDate,
): Record<LocalDate, { item: T; years: number | null }[]> {
  const out: Record<LocalDate, { item: T; years: number | null }[]> = {};
  for (const item of dates) {
    const cal = item.calendar ?? 'ad';
    for (let year = yearOf(from, cal); year <= yearOf(to, cal); year += 1) {
      if (item.year !== null && year < item.year) continue;
      const on = occurrenceIn(item, year);
      if (on === null || on < from || on > to) continue;
      (out[on] ??= []).push({ item, years: yearsAt(item.year, on, cal) });
    }
  }
  return out;
}

export type Upcoming<T> = { item: T; on: LocalDate; inDays: number; years: number | null };

/**
 * Every date's next occurrence, nearest first (ties by name), within `days`
 * days of today when given.
 */
export function upcoming<T extends AnnualDate & { name: string; calendar?: CalendarKind }>(
  dates: readonly T[],
  today: LocalDate,
  days?: number,
): Upcoming<T>[] {
  return dates
    .flatMap((item) => {
      const on = nextOccurrence(item, today);
      if (on === null) return [];
      return [
        { item, on, inDays: daysBetween(today, on), years: yearsAt(item.year, on, item.calendar) },
      ];
    })
    .filter((u) => days === undefined || u.inDays <= days)
    .sort((a, b) => a.inDays - b.inDays || a.item.name.localeCompare(b.item.name));
}

const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/**
 * The most recent year in which this day and month has already happened
 * (today counts): a sensible year to start from when the owner says they
 * know it, so the date is never in the future. 29 February looks back to the
 * last leap year; a BS day 32 looks back to a year whose month has one.
 */
export function latestPastYear(date: YearlyDay, today: LocalDate): number {
  if (date.calendar === 'bs') {
    let year = adToBs(today)?.year ?? parts(today)[0] + 57;
    for (; year >= BS_FIRST_YEAR; year -= 1) {
      const ad = bsDayExists(date.month, date.day, year)
        ? bsToAd({ year, month: date.month, day: date.day })
        : null;
      if (ad !== null && ad <= today) return year;
    }
    return BS_FIRST_YEAR;
  }
  let year = parts(today)[0];
  const fits = (y: number) => !(date.month === 2 && date.day === 29) || isLeapYear(y);
  while (!fits(year) || fromParts(year, date.month, date.day) > today) year -= 1;
  return year;
}

/** A fresh yearly date for a form: the 1st of this month in the owner's calendar, year unknown. */
export function startingAnnualDate(calendar: CalendarKind, today: LocalDate): AnnualDate {
  const bs = calendar === 'bs' ? adToBs(today) : null;
  if (bs) return { calendar: 'bs', month: bs.month, day: 1, year: null };
  return { calendar: 'ad', month: parts(today)[1], day: 1, year: null };
}
