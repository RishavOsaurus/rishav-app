import { parts, type LocalDate } from '@/lib/time';

import { adToBs, BS_MONTHS, bsToAd } from './bs';
import { monthDays, type MonthRef } from './month';

export type Holiday = {
  name: string;
  /** Who it's for, when it isn't a day off for everyone. */
  only?: string;
};

type Entry = [month: number, day: number, name: string, only?: string];

const VALLEY = 'Kathmandu Valley only';

/**
 * Public holidays by BS year, from the Government of Nepal's yearly notice.
 * 2083: Nepal Gazette vol. 75 no. 67 (18 Falgun 2082). Festivals follow the
 * moon, so their dates can't be calculated: add each new year from its notice.
 * Days the notice leaves undated (Eid, Bhoto Jatra…) are not listed.
 */
const NOTICES: Record<number, readonly Entry[]> = {
  2083: [
    [1, 1, 'Nepali New Year'],
    [1, 18, 'Buddha Jayanti'],
    [1, 18, 'Labour Day'],
    [2, 15, 'Republic Day'],
    [5, 12, 'Janai Purnima / Raksha Bandhan'],
    [5, 13, 'Gai Jatra', 'Kathmandu Valley and Newar community'],
    [5, 19, 'Krishna Janmashtami'],
    [5, 19, 'Gaura Parva', 'Communities that observe it'],
    [5, 29, 'Haritalika Teej', 'Women'],
    [6, 3, 'Constitution Day'],
    [6, 9, 'Indra Jatra', VALLEY],
    [6, 18, 'Jitiya', 'Women who observe it'],
    [6, 25, 'Ghatasthapana'],
    [6, 31, 'Dashain'],
    [7, 1, 'Dashain'],
    [7, 2, 'Dashain'],
    [7, 3, 'Dashain'],
    [7, 4, 'Dashain'],
    [7, 5, 'Dashain'],
    [7, 6, 'Dashain'],
    [7, 22, 'Tihar'],
    [7, 23, 'Tihar'],
    [7, 24, 'Tihar'],
    [7, 25, 'Tihar'],
    [7, 25, 'Falgunanda Jayanti', 'Kirat community'],
    [7, 26, 'Tihar'],
    [7, 29, 'Chhath'],
    [8, 17, 'Day of Persons with Disabilities', 'Employees with disabilities'],
    [9, 9, 'Udhauli / Yomari Punhi'],
    [9, 10, 'Christmas Day'],
    [9, 15, 'Tamu Lhosar'],
    [9, 27, 'Prithvi Jayanti'],
    [10, 1, 'Maghe Sankranti'],
    [10, 16, 'Martyrs’ Day'],
    [10, 24, 'Sonam Lhosar'],
    [10, 28, 'Basanta Panchami', 'Schools and colleges'],
    [11, 7, 'Democracy Day'],
    [11, 22, 'Maha Shivaratri'],
    [11, 24, 'International Women’s Day'],
    [11, 25, 'Gyalpo Lhosar'],
    [12, 7, 'Fagu Purnima (Holi)', 'Hills and mountains'],
    [12, 8, 'Fagu Purnima (Holi)', 'Terai'],
    [12, 23, 'Ghode Jatra', VALLEY],
  ],
};

/** Days that keep the same date every year, for years whose notice isn't here yet. */
const FIXED_BS: readonly Entry[] = [
  [1, 1, 'Nepali New Year'],
  [2, 15, 'Republic Day'],
  [6, 3, 'Constitution Day'],
  [9, 15, 'Tamu Lhosar'],
  [9, 27, 'Prithvi Jayanti'],
  [10, 1, 'Maghe Sankranti'],
  [10, 16, 'Martyrs’ Day'],
  [11, 7, 'Democracy Day'],
];
const FIXED_AD: readonly Entry[] = [
  [3, 8, 'International Women’s Day'],
  [5, 1, 'Labour Day'],
  [12, 25, 'Christmas Day'],
];

const NOTICE_YEARS = Object.keys(NOTICES).map(Number);
const FIRST_YEAR = Math.min(...NOTICE_YEARS);

const pick = (entries: readonly Entry[], month: number, day: number): Holiday[] =>
  entries
    .filter(([m, d]) => m === month && d === day)
    .map(([, , name, only]) => (only ? { name, only } : { name }));

/** The public holidays on a day. Nothing before the first year listed. */
export function holidaysOn(date: LocalDate): Holiday[] {
  const bs = adToBs(date);
  if (!bs || bs.year < FIRST_YEAR) return [];
  const notice = NOTICES[bs.year];
  if (notice) return pick(notice, bs.month, bs.day);
  const [, month, day] = parts(date);
  return [...pick(FIXED_BS, bs.month, bs.day), ...pick(FIXED_AD, month, day)];
}

/** A day off for everyone: its number is red. */
export const isDayOff = (holidays: readonly Holiday[]) => holidays.some((h) => !h.only);

/** What to say under a month whose holidays are not all known; null when they are. */
export function holidayNote(month: MonthRef): string | null {
  const days = monthDays(month);
  const years = [days[0], days[days.length - 1]].map((d) => (d ? adToBs(d)?.year : undefined));
  const missing = years.find((y) => y !== undefined && y > FIRST_YEAR && !NOTICES[y]);
  if (missing !== undefined) {
    return `Festival dates for ${missing} aren’t added yet, so only fixed holidays show.`;
  }
  if (years.some((y) => y !== undefined && y < FIRST_YEAR)) {
    return `Holidays show from ${BS_MONTHS[0]} ${FIRST_YEAR}.`;
  }
  return null;
}

/** For tests: every listed day exists in its year's calendar. */
export const noticeDays = () =>
  NOTICE_YEARS.flatMap((year) =>
    NOTICES[year].map(([month, day, name]) => ({ name, date: bsToAd({ year, month, day }) })),
  );
