import { useMemo } from 'react';

import { usePlanQuery } from '@/features/plan/hooks/use-plan';
import { monthDays, monthOf, shiftMonth, type MonthRef } from '@/lib/calendar/month';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import { getAccount, listAccounts } from '../data/accounts-repo';
import { allCategories } from '../data/categories-repo';
import { listLines } from '../data/lines-repo';
import {
  getTransaction,
  listTransactions,
  type TransactionFilters,
} from '../data/transactions-repo';
import { summarise } from '../domain/totals';

// Every query sits under ['plan', 'money', …], so usePlanWrite refreshes them too.
export const useAccounts = () => usePlanQuery(['money', 'accounts'], listAccounts);
export const useAccount = (id: string) =>
  usePlanQuery(['money', 'account', id], (db) => getAccount(db, id));
export const useTransactions = (filters: TransactionFilters) =>
  usePlanQuery(['money', 'transactions', filters], (db) => listTransactions(db, filters));
export const useTransaction = (id: string) =>
  usePlanQuery(['money', 'transaction', id], (db) => getTransaction(db, id));

/** The owner's own categories: `all` includes deleted ones, which history still names. */
export function useOwnCategories() {
  const query = usePlanQuery(['money', 'categories'], allCategories);
  const { data } = query;
  return useMemo(
    () => ({
      isPending: query.isPending,
      active: (data ?? []).filter((c) => c.deleted_at === null),
      byId: new Map((data ?? []).map((c) => [c.id, c])),
    }),
    [data, query.isPending],
  );
}

/** The month `back` months ago in the owner's calendar (0 = this month). */
export function useMonthBack(back: number): MonthRef {
  const cal = useCalendar();
  const thisMonth = monthOf(useToday(), cal);
  return shiftMonth(thisMonth, -back) ?? thisMonth;
}

/** What a month adds up to. */
export function useMonthMoney(month: MonthRef) {
  const days = monthDays(month);
  const range = { from: days[0], to: days[days.length - 1] };
  const { data, isPending } = usePlanQuery(['money', 'lines', range], async (db) => ({
    lines: await listLines(db, range),
    // A month with only transfers has figures of zero, but isn't empty.
    any: (await listTransactions(db, { ...range, limit: 1 })).length > 0,
  }));
  const own = useOwnCategories();
  const summary = useMemo(() => summarise(data?.lines ?? [], own.byId), [data, own.byId]);
  return {
    summary,
    empty: !data?.any && !data?.lines.length,
    isPending: isPending || own.isPending,
  };
}
