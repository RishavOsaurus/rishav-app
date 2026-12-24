import type { MonthRef } from '@/lib/calendar/month';
import type { LocalDate } from '@/lib/time';

import { rangeOf, type Line } from './budgets';
import { summarise, type Summary } from './totals';
import type { CategoryRow, Paisa } from './types';

type Own = ReadonlyMap<string, Pick<CategoryRow, 'name' | 'parent'>>;

export type MonthReport = Summary & {
  month: MonthRef;
  /** What everything was worth at the end of the month (or now, for this month). */
  netWorth: Paisa;
};

/** Anything that changed what the owner is worth, on the day it happened. */
export type Change = { day: LocalDate; amount: Paisa };

export type YearReport = {
  months: MonthReport[];
  total: Summary;
  /** Whole percent of income not spent; null without income. */
  savingsRate: number | null;
};

/** A year in either calendar, month by month, up to the month `today` is in. */
export function yearReport(
  year: number,
  cal: MonthRef['cal'],
  lines: readonly Line[],
  worth: { opening: Paisa; changes: readonly Change[] },
  own: Own,
  today: LocalDate,
): YearReport {
  const months: MonthReport[] = [];
  const inYear: Line[] = [];
  for (let m = 1; m <= 12; m++) {
    const month = { cal, year, month: m };
    const range = rangeOf(month);
    if (!range || range.from > today) break;
    const these = lines.filter((l) => l.day >= range.from && l.day <= range.to);
    inYear.push(...these);
    months.push({
      ...summarise(these, own),
      month,
      netWorth: worth.changes
        .filter((c) => c.day <= range.to)
        .reduce((sum, c) => sum + c.amount, worth.opening),
    });
  }
  const total = summarise(inYear, own);
  return {
    months,
    total,
    savingsRate: total.income > 0 ? Math.floor((total.left / total.income) * 100) : null,
  };
}
