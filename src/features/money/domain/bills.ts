import { nextDue, parseRecurrence } from '@/features/plan/domain/recurrence';
import { addDays, type LocalDate } from '@/lib/time';

import type { BillRow } from './types';

type Schedule = Pick<BillRow, 'recurrence' | 'first_due' | 'next_due' | 'end_day'>;

/**
 * The due day after the current one. Counted from the first due day, not the
 * last one, so a bill on the 31st goes 31 Jan, 28 Feb, 31 Mar.
 */
export function followingDue(bill: Pick<BillRow, 'recurrence' | 'first_due' | 'next_due'>) {
  const rule = parseRecurrence(bill.recurrence);
  return rule ? nextDue(rule, bill.first_due, addDays(bill.next_due, 1)) : null;
}

/** Past its last day: nothing more is due. */
export const isFinished = (bill: Pick<BillRow, 'next_due' | 'end_day'>) =>
  bill.end_day !== null && bill.next_due > bill.end_day;

export const isActive = (bill: Pick<BillRow, 'next_due' | 'end_day' | 'paused_at'>) =>
  bill.paused_at === null && !isFinished(bill);

/** Every due day up to and including `to`, the overdue one included. */
export function duesUntil(bill: Schedule, to: LocalDate): LocalDate[] {
  const out: LocalDate[] = [];
  let next: LocalDate | null = bill.next_due;
  // 400 covers a year of daily payments; the limit only guards a broken rule.
  while (next !== null && next <= to && out.length < 400) {
    if (bill.end_day !== null && next > bill.end_day) break;
    out.push(next);
    next = followingDue({ ...bill, next_due: next });
  }
  return out;
}
