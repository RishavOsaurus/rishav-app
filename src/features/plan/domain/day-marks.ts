import type { DayMarks } from '@/components/calendar-grid';
import { dateTitle } from '@/features/people/domain/labels';
import type { DateKind } from '@/features/people/domain/types';
import { holidaysOn, isDayOff } from '@/lib/calendar/holidays';
import type { LocalDate } from '@/lib/time';

type PersonDate = { item: { name: string; kind: DateKind; label: string | null } };

/** Puts together what every day in view holds; plain days are left out. */
export function dayMarks(
  days: readonly LocalDate[],
  from: {
    open: Record<LocalDate, number>;
    done: Record<LocalDate, number>;
    people: Record<LocalDate, readonly PersonDate[]>;
  },
): Record<LocalDate, DayMarks> {
  const marks: Record<LocalDate, DayMarks> = {};
  for (const day of days) {
    const holidays = holidaysOn(day);
    const people = from.people[day] ?? [];
    const open = from.open[day] ?? 0;
    const done = from.done[day] ?? 0;
    if (holidays.length + people.length + open + done === 0) continue;
    marks[day] = {
      open,
      done,
      people: people.map(({ item }) => `${item.name}, ${dateTitle(item.kind, item.label)}`),
      holidays: holidays.map((h) => (h.only ? `${h.name} (${h.only})` : h.name)),
      dayOff: isDayOff(holidays),
    };
  }
  return marks;
}
