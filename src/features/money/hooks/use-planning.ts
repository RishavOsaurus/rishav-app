import { usePlanQuery } from '@/features/plan/hooks/use-plan';
import { useToday } from '@/lib/use-today';

import { getBill, listBills } from '../data/bills-repo';
import { listBudgetStates } from '../data/budgets-repo';
import { getDebt, listDebts, listRepayments } from '../data/debts-repo';
import { listDebtMovements, listLines, listWorth } from '../data/lines-repo';
import { getSavingsGoal, listContributions, listSavingsGoals } from '../data/savings-repo';

// Under ['plan', 'money', …] like the rest of Money, so every write refreshes them.
export const useBills = () => usePlanQuery(['money', 'bills'], listBills);
export const useBill = (id: string) => usePlanQuery(['money', 'bill', id], (db) => getBill(db, id));
export const useDebts = () => usePlanQuery(['money', 'debts'], listDebts);
export const useDebt = (id: string) => usePlanQuery(['money', 'debt', id], (db) => getDebt(db, id));
export const useRepayments = (debtId: string) =>
  usePlanQuery(['money', 'repayments', debtId], (db) => listRepayments(db, debtId));
export const useDebtMovements = () => usePlanQuery(['money', 'debt-movements'], listDebtMovements);
export const useSavingsGoals = () => usePlanQuery(['money', 'savings'], listSavingsGoals);
export const useSavingsGoal = (id: string) =>
  usePlanQuery(['money', 'saving', id], (db) => getSavingsGoal(db, id));
export const useContributions = (goalId: string) =>
  usePlanQuery(['money', 'contributions', goalId], (db) => listContributions(db, goalId));
export function useBudgets() {
  const today = useToday();
  return usePlanQuery(['money', 'budgets', today], (db) => listBudgetStates(db, today));
}
/** All income and spending ever, for a budget's past months and for reports. */
export const useAllLines = () => usePlanQuery(['money', 'lines'], (db) => listLines(db));
export const useWorth = () => usePlanQuery(['money', 'worth'], listWorth);
