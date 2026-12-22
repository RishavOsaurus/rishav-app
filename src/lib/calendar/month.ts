import { addDays, daysInMonth, fromParts, parts, weekday, type LocalDate } from '@/lib/time';

import { adToBs, BS_FIRST_YEAR, BS_LAST_YEAR, bsDaysInMonth, bsMonthDays } from './bs';
import { adMonthName, bsMonthName, weekdayLong } from './format';
import type { CalendarKind } from './preference';

/** A month in one calendar. month is 1–12 (Baisakh = 1 in BS). */
export type MonthRef = { cal: CalendarKind; year: number; month: number };

/** The month a day falls in (AD when the day is outside the Nepali table). */
export function monthOf(date: LocalDate, cal: CalendarKind): MonthRef {
  const bs = cal === 'bs' ? adToBs(date) : null;
  if (bs) return { cal, year: bs.year, month: bs.month };
  const [year, month] = parts(date);
  return { cal: 'ad', year, month };
}

/** The day's number in a calendar: 16 (AD) or 1 (BS) for 16 Dec 2026. */
export function dayNumber(date: LocalDate, cal: CalendarKind): number {
  return (cal === 'bs' ? adToBs(date)?.day : null) ?? parts(date)[2];
}

/** Every day of the month, first to last; empty outside the Nepali table. */
export function monthDays({ cal, year, month }: MonthRef): LocalDate[] {
  if (cal === 'bs') return bsMonthDays(year, month);
  const length = daysInMonth(year, month);
  return Array.from({ length }, (_, i) => fromParts(year, month, i + 1));
}

/** Six Monday-first weeks covering the month (empty outside the Nepali table). */
export function monthGridDays(ref: MonthRef): LocalDate[] {
  const days = monthDays(ref);
  if (days.length === 0) return [];
  const start = addDays(days[0], -((weekday(days[0]) + 6) % 7));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function inMonth(date: LocalDate, ref: MonthRef): boolean {
  const m = monthOf(date, ref.cal);
  return m.cal === ref.cal && m.year === ref.year && m.month === ref.month;
}

export function monthExists({ cal, year, month }: MonthRef): boolean {
  if (cal === 'bs') return bsDaysInMonth(year, month) !== null;
  return year >= 1 && year <= 9999 && month >= 1 && month <= 12;
}

/** The month `by` months away, or null past the end of the Nepali table. */
export function shiftMonth(ref: MonthRef, by: number): MonthRef | null {
  const index = ref.year * 12 + (ref.month - 1) + by;
  const next = { cal: ref.cal, year: Math.floor(index / 12), month: (index % 12) + 1 };
  return monthExists(next) ? next : null;
}

/** "December 2026" or "Poush 2083". */
export function monthTitle({ cal, year, month }: MonthRef): string {
  return cal === 'bs' ? `${bsMonthName(month)} ${year}` : `${adMonthName(month, true)} ${year}`;
}

/** The same month in the other calendar, small under the title: "Dec 2026 – Jan 2027". */
export function otherSpan(ref: MonthRef): string {
  const days = monthDays(ref);
  if (days.length === 0) return '';
  const name = (date: LocalDate) => {
    if (ref.cal === 'bs') {
      const [y, m] = parts(date);
      return { month: adMonthName(m), year: y };
    }
    const bs = adToBs(date);
    return bs ? { month: bsMonthName(bs.month), year: bs.year } : null;
  };
  const a = name(days[0]);
  const b = name(days[days.length - 1]);
  if (!a || !b) return '';
  if (a.year === b.year) return `${a.month} – ${b.month} ${b.year}`;
  return `${a.month} ${a.year} – ${b.month} ${b.year}`;
}

/** Both calendars, main one first: "Wednesday 1 Poush 2083, 16 December 2026". */
export function spokenDate(date: LocalDate, cal: CalendarKind): string {
  const [y, m, d] = parts(date);
  const ad = `${d} ${adMonthName(m, true)} ${y}`;
  const bs = adToBs(date);
  const bsText = bs ? `${bs.day} ${bsMonthName(bs.month)} ${bs.year}` : null;
  const [main, other] = cal === 'bs' && bsText ? [bsText, ad] : [ad, bsText];
  return [`${weekdayLong(date)} ${main}`, other].filter(Boolean).join(', ');
}

export const BS_RANGE_NOTE = `The Nepali calendar here covers ${BS_FIRST_YEAR}–${BS_LAST_YEAR} BS.`;

/** The first and last AD day of a year in a calendar; null outside the Nepali table. */
export function yearRange(
  year: number,
  cal: CalendarKind,
): { from: LocalDate; to: LocalDate } | null {
  if (cal === 'ad') return { from: fromParts(year, 1, 1), to: fromParts(year, 12, 31) };
  const from = bsMonthDays(year, 1)[0];
  const last = bsMonthDays(year, 12);
  return from && last.length > 0 ? { from, to: last[last.length - 1] } : null;
}
