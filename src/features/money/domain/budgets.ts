import { monthDays, monthOf, shiftMonth, type MonthRef } from '@/lib/calendar/month';
import type { LocalDate } from '@/lib/time';

import { formatMoney } from './amount';
import { categoryInfo } from './categories';
import type { BudgetRow, CategoryRow, Paisa, TransactionType } from './types';

/** One piece of income or spending: a transaction, a part of a split one, or a debt's interest. */
export type Line = {
  day: LocalDate;
  type: TransactionType;
  amount: Paisa;
  category: string | null;
  category_id: string | null;
};
type Own = ReadonlyMap<string, Pick<CategoryRow, 'name' | 'parent'>>;
export type Range = { from: LocalDate; to: LocalDate };

/** Whether a line counts towards a budget. A built-in category includes the owner's own under it. */
export function countsFor(
  budget: Pick<BudgetRow, 'category' | 'category_id'>,
  line: Line,
  own: Own,
): boolean {
  if (line.type !== 'expense' && line.type !== 'refund') return false;
  if (budget.category_id !== null) return line.category_id === budget.category_id;
  if (budget.category !== null) return categoryInfo(line, own)?.root === budget.category;
  return true;
}

export const spentOn = (
  budget: Pick<BudgetRow, 'category' | 'category_id'>,
  lines: readonly Line[],
  { from, to }: Range,
  own: Own,
): Paisa =>
  lines
    .filter((l) => l.day >= from && l.day <= to && countsFor(budget, l, own))
    .reduce((sum, l) => sum + (l.type === 'expense' ? l.amount : -l.amount), 0);

export function rangeOf(month: MonthRef): Range | null {
  const days = monthDays(month);
  return days.length > 0 ? { from: days[0], to: days[days.length - 1] } : null;
}

export type BudgetState = {
  range: Range;
  /** The month it covers; null for a custom period. */
  month: MonthRef | null;
  /** The budget plus anything carried over. */
  limit: Paisa;
  carried: Paisa;
  spent: Paisa;
  left: Paisa;
  /** "warn" at the owner's warning level, "over" once it's all gone. */
  level: 'ok' | 'warn' | 'over';
};

function state(
  budget: BudgetRow,
  range: Range,
  month: MonthRef | null,
  carried: Paisa,
  spent: Paisa,
): BudgetState {
  const limit = budget.amount + carried;
  const over = spent > limit;
  const warn = budget.alert_percent !== null && spent * 100 >= limit * budget.alert_percent;
  return {
    range,
    month,
    limit,
    carried,
    spent,
    left: limit - spent,
    level: over ? 'over' : warn ? 'warn' : 'ok',
  };
}

/**
 * A budget's months from its first up to the one `today` is in, oldest first
 * (or its one custom period). With carry-over, what's left of a month is added
 * to the next; overspending isn't taken off it.
 */
export function budgetHistory(
  budget: BudgetRow,
  lines: readonly Line[],
  own: Own,
  today: LocalDate,
): BudgetState[] {
  if (budget.period === 'custom') {
    const range = { from: budget.start_day, to: budget.end_day ?? budget.start_day };
    return [state(budget, range, null, 0, spentOn(budget, lines, range, own))];
  }
  const out: BudgetState[] = [];
  let carried = 0;
  let month: MonthRef | null = monthOf(budget.start_day, budget.calendar);
  for (let i = 0; month !== null && i < 1200; i++) {
    const range = rangeOf(month);
    // Always at least the first month, so a budget set for next month still shows.
    if (!range || (range.from > today && out.length > 0)) break;
    const s = state(budget, range, month, carried, spentOn(budget, lines, range, own));
    out.push(s);
    carried = budget.rollover === 1 ? Math.max(0, s.left) : 0;
    month = shiftMonth(month, 1);
  }
  return out;
}

/** The state that matters now: the current month, or the custom period. */
export const budgetNow = (...args: Parameters<typeof budgetHistory>): BudgetState => {
  const all = budgetHistory(...args);
  return all[all.length - 1];
};

export const budgetName = (budget: Pick<BudgetRow, 'category' | 'category_id'>, own: Own): string =>
  categoryInfo(budget, own)?.name ?? 'All spending';

const RANK = { ok: 0, warn: 1, over: 2 } as const;
export type Level = BudgetState['level'];

/** The budgets a new expense just pushed past the warning level, or over. */
export const newlyPassed = <T extends { id: string; level: Level }>(
  before: readonly T[],
  after: readonly T[],
): T[] =>
  after.filter((a) => RANK[a.level] > RANK[before.find((b) => b.id === a.id)?.level ?? 'ok']);

export const leftText = (s: Pick<BudgetState, 'left'>): string =>
  s.left < 0 ? `${formatMoney(-s.left)} over` : `${formatMoney(s.left)} left`;
