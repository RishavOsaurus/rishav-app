import { dateConfigMap } from 'nepali-date-converter';

import { addDays, daysBetween, type LocalDate } from '@/lib/time';

/**
 * Bikram Sambat (BS) ↔ AD on calendar days. BS month lengths change from
 * year to year and can't be computed, so they come from published tables
 * (nepali-date-converter's `dateConfigMap`, 2000–2090 BS). Only the table is
 * used; the arithmetic here works on local YYYY-MM-DD days, so the phone's
 * time zone can never shift a date. Outside the table everything returns null.
 */

/** A BS date. month is 1 (Baisakh) to 12 (Chaitra). */
export type BsDate = { year: number; month: number; day: number };

export const BS_MONTHS = [
  'Baisakh',
  'Jestha',
  'Asar',
  'Shrawan',
  'Bhadra',
  'Asoj',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
] as const;

/** 1 Baisakh 2000 BS. */
const EPOCH_AD: LocalDate = '1943-04-14';

const years = Object.keys(dateConfigMap)
  .map(Number)
  .sort((a, b) => a - b);
export const BS_FIRST_YEAR = years[0];
export const BS_LAST_YEAR = years[years.length - 1];

/** Month lengths per BS year, in table order (Baisakh first). */
const LENGTHS = new Map<number, number[]>(
  years.map((y) => [y, Object.values(dateConfigMap[String(y) as keyof typeof dateConfigMap])]),
);

/** Days from the epoch to 1 Baisakh of each year. */
const YEAR_START = new Map<number, number>();
{
  let total = 0;
  for (const y of years) {
    YEAR_START.set(y, total);
    total += LENGTHS.get(y)!.reduce((a, b) => a + b, 0);
  }
}

export function bsDaysInMonth(year: number, month: number): number | null {
  return LENGTHS.get(year)?.[month - 1] ?? null;
}

/** The AD day for a BS date, or null if it's outside the table or not a real day. */
export function bsToAd({ year, month, day }: BsDate): LocalDate | null {
  const lengths = LENGTHS.get(year);
  if (!lengths || month < 1 || month > 12 || day < 1 || day > lengths[month - 1]) return null;
  let offset = YEAR_START.get(year)!;
  for (let m = 0; m < month - 1; m++) offset += lengths[m];
  return addDays(EPOCH_AD, offset + day - 1);
}

/** The BS date for an AD day, or null if it's outside the table. */
export function adToBs(date: LocalDate): BsDate | null {
  let offset = daysBetween(EPOCH_AD, date);
  if (offset < 0) return null;
  for (const year of years) {
    const lengths = LENGTHS.get(year)!;
    const total = lengths.reduce((a, b) => a + b, 0);
    if (offset >= total) {
      offset -= total;
      continue;
    }
    for (let m = 0; m < 12; m++) {
      if (offset < lengths[m]) return { year, month: m + 1, day: offset + 1 };
      offset -= lengths[m];
    }
  }
  return null;
}

/**
 * Moves a BS date by whole months, keeping the anchor day where the month
 * has it and using the month's last day where it doesn't (32 Asar → 31).
 */
export function addBsMonths(date: BsDate, months: number, anchorDay = date.day): BsDate | null {
  const index = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const length = bsDaysInMonth(year, month);
  if (length === null) return null;
  return { year, month, day: Math.min(anchorDay, length) };
}

/** The AD days of a BS month, first to last (empty outside the table). */
export function bsMonthDays(year: number, month: number): LocalDate[] {
  const first = bsToAd({ year, month, day: 1 });
  const length = bsDaysInMonth(year, month);
  if (!first || length === null) return [];
  return Array.from({ length }, (_, i) => addDays(first, i));
}
