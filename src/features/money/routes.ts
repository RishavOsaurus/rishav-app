import type { Href } from 'expo-router';

import type { Direction, EntryType } from './domain/types';

/*
 * Links to the money pages, cast in one place: the generated route types don't
 * list folder routes with an id. The screen tests check these really open.
 */
const href = (pathname: string, params: Record<string, string | undefined> = {}) =>
  ({
    pathname,
    params: Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined)),
  }) as unknown as Href;

export const newTransactionHref = (type: EntryType = 'expense', accountId?: string) =>
  href('/transaction/new', { type, accountId });
export const transactionHref = (id: string) => href('/transaction/[id]', { id });
export const transactionsHref = (accountId?: string) => href('/money/all', { accountId });
export const newAccountHref = href('/account/new');
export const accountHref = (id: string) => href('/account/[id]', { id });
export const accountEditHref = (id: string) => href('/account/[id]/edit', { id });
export const categoriesHref = href('/money/categories');
/** Add one of the owner's own categories, or edit it when `id` is given. */
export const categoryHref = (direction: Direction, id?: string) =>
  href('/money/category', { direction, id });

export const billsHref = href('/money/bills');
export const newBillHref = href('/bill/new');
export const billHref = (id: string) => href('/bill/[id]', { id });
export const billEditHref = (id: string) => href('/bill/[id]/edit', { id });
export const debtsHref = href('/money/debts');
export const newDebtHref = href('/debt/new');
export const debtHref = (id: string) => href('/debt/[id]', { id });
export const debtEditHref = (id: string) => href('/debt/[id]/edit', { id });
export const repayHref = (id: string) => href('/debt/[id]/repay', { id });
export const savingsHref = href('/money/savings');
export const newSavingHref = href('/saving/new');
export const savingHref = (id: string) => href('/saving/[id]', { id });
export const savingEditHref = (id: string) => href('/saving/[id]/edit', { id });
export const budgetsHref = href('/money/budgets');
/** Set a budget, or change one when `id` is given. */
export const budgetFormHref = (id?: string) => href('/money/budget', { id });
export const reportsHref = href('/money/reports');
