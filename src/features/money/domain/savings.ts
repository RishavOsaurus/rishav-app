import { daysBetween, type LocalDate } from '@/lib/time';

import type { ContributionRow, Paisa } from './types';

export const savedSoFar = (contributions: readonly Pick<ContributionRow, 'amount'>[]): Paisa =>
  contributions.reduce((sum, c) => sum + c.amount, 0);

/** Whole percent, never over 100 and never rounded up to it. */
export const percentOf = (part: Paisa, whole: Paisa): number =>
  whole <= 0 ? 0 : Math.min(100, Math.max(0, Math.floor((part / whole) * 100)));

/** What to set aside each month (30.4 days) to make it by the day; null when there's no day left. */
export function monthlyNeed(
  target: Paisa,
  saved: Paisa,
  targetDay: LocalDate | null,
  today: LocalDate,
): Paisa | null {
  if (targetDay === null || targetDay <= today || saved >= target) return null;
  const months = Math.max(1, daysBetween(today, targetDay) / 30.4);
  // Rounded up to a whole rupee, so following it always gets there.
  return Math.ceil((target - saved) / months / 100) * 100;
}
