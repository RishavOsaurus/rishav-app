/**
 * Dates and times. Two kinds, kept apart on purpose:
 * - Instants (created_at, reminders) are UTC ISO strings: `2026-12-16T09:30:00.000Z`.
 * - Calendar dates (a task's due date) are local `YYYY-MM-DD` strings with no
 *   time zone, so "due Tuesday" stays Tuesday wherever the phone is.
 */

export type LocalDate = string; // YYYY-MM-DD
export type LocalTime = string; // HH:mm

export const nowIso = (now: Date = new Date()): string => now.toISOString();

const pad = (n: number) => String(n).padStart(2, '0');

/** The phone's local calendar date for an instant. */
export function toLocalDate(date: Date): LocalDate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const todayLocal = (now: Date = new Date()): LocalDate => toLocalDate(now);

export const isLocalDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = parts(value);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
};

export const isLocalTime = (value: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** [year, month 1–12, day]. */
export function parts(date: LocalDate): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

export const fromParts = (y: number, m: number, d: number): LocalDate => `${y}-${pad(m)}-${pad(d)}`;

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Calendar arithmetic on dates only (no time zones, no DST). */
export function addDays(date: LocalDate, days: number): LocalDate {
  const [y, m, d] = parts(date);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return fromParts(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** Adds months, clamping to the month's last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(date: LocalDate, months: number, anchorDay?: number): LocalDate {
  const [y, m, d] = parts(date);
  const index = y * 12 + (m - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return fromParts(year, month, Math.min(anchorDay ?? d, daysInMonth(year, month)));
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(date: LocalDate): number {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Whole days from `a` to `b` (negative if b is earlier). */
export function daysBetween(a: LocalDate, b: LocalDate): number {
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

/** The instant for a local date and time on this phone, as UTC ISO. */
export function localDateTimeToIso(date: LocalDate, time: LocalTime): string {
  const [y, m, d] = parts(date);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0).toISOString();
}
