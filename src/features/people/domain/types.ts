import type { CalendarKind } from '@/lib/calendar/preference';
import type { AlertStyle } from '@/lib/notifications/alert-style';
import type { LocalDate, LocalTime } from '@/lib/time';

export const CATEGORIES = ['family', 'friends', 'work', 'other'] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABELS: Record<Category, string> = {
  family: 'Family',
  friends: 'Friends',
  work: 'Work',
  other: 'Other',
};

export const DATE_KINDS = ['birthday', 'anniversary', 'custom'] as const;
export type DateKind = (typeof DATE_KINDS)[number];

export type PersonRow = {
  id: string;
  name: string;
  relationship: string | null;
  category: Category;
  phone: string | null;
  email: string | null;
  notes: string | null;
  /** The last day the owner was in touch (local YYYY-MM-DD). */
  last_contact: LocalDate | null;
  /** 1 = birthday and date reminders on for this person. */
  remind: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

/**
 * A date that comes round every year. Month 1–12 and the year (null when
 * unknown) are in `calendar`: AD when not said, or Nepali (BS).
 */
export type AnnualDate = {
  month: number;
  day: number;
  year: number | null;
  calendar?: CalendarKind;
};

export type ImportantDateRow = AnnualDate & {
  calendar: CalendarKind;
  id: string;
  person_id: string;
  kind: DateKind;
  /** The name of a custom date ("Name day"); null for birthdays and anniversaries. */
  label: string | null;
  remind: number;
  /** An alarm rings on the day; the day before is always a notification. */
  alert_style: AlertStyle;
  /** The local time its reminders arrive. */
  remind_time: LocalTime;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};
