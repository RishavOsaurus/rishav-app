import { parts, type LocalDate } from '@/lib/time';

import { adToBs, BS_MONTHS } from './bs';
import type { CalendarKind } from './preference';

const AD_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const AD_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const weekdayShort = (date: LocalDate) => DAY_SHORT[weekdayOf(date)];
export const weekdayLong = (date: LocalDate) => DAY_LONG[weekdayOf(date)];

function weekdayOf(date: LocalDate): number {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export const adMonthName = (month: number, long = false) => (long ? AD_LONG : AD_SHORT)[month - 1];
export const bsMonthName = (month: number) => BS_MONTHS[month - 1];

export type DateStyle =
  /** "Wed 16 Dec" · "Wed 1 Poush" */
  | 'weekdayDayMonth'
  /** "16 Dec" · "1 Poush" */
  | 'dayMonth'
  /** "16 Dec 2026" · "Poush 1, 2083" */
  | 'dayMonthYear'
  /** "December 2026" · "Poush 2083" */
  | 'monthYear'
  /** "Wednesday, 16 December" · "Wednesday, 1 Poush" */
  | 'long';

/**
 * A day written in the chosen calendar. A day outside the Nepali table falls
 * back to AD rather than showing a wrong date.
 */
export function formatDate(date: LocalDate, cal: CalendarKind, style: DateStyle): string {
  const bs = cal === 'bs' ? adToBs(date) : null;
  if (bs) {
    const month = bsMonthName(bs.month);
    switch (style) {
      case 'weekdayDayMonth':
        return `${weekdayShort(date)} ${bs.day} ${month}`;
      case 'dayMonth':
        return `${bs.day} ${month}`;
      case 'dayMonthYear':
        return `${month} ${bs.day}, ${bs.year}`;
      case 'monthYear':
        return `${month} ${bs.year}`;
      case 'long':
        return `${weekdayLong(date)}, ${bs.day} ${month}`;
    }
  }
  const [y, m, d] = parts(date);
  switch (style) {
    case 'weekdayDayMonth':
      return `${weekdayShort(date)} ${d} ${adMonthName(m)}`;
    case 'dayMonth':
      return `${d} ${adMonthName(m)}`;
    case 'dayMonthYear':
      return `${d} ${adMonthName(m)} ${y}`;
    case 'monthYear':
      return `${adMonthName(m, true)} ${y}`;
    case 'long':
      return `${weekdayLong(date)}, ${d} ${adMonthName(m, true)}`;
  }
}

/** The year a day falls in, in the chosen calendar (AD outside the Nepali table). */
export function yearOf(date: LocalDate, cal: CalendarKind): number {
  return (cal === 'bs' ? adToBs(date)?.year : null) ?? parts(date)[0];
}
