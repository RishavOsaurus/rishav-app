import type { DebtRow, Paisa, RepaymentRow } from './types';

type Debt = Pick<DebtRow, 'direction' | 'amount'>;
type Paid = Pick<RepaymentRow, 'amount' | 'interest'>;

/** What's still to be paid back. Never below zero, even if too much was paid. */
export const outstanding = (debt: Debt, repayments: readonly Paid[]): Paisa =>
  Math.max(0, debt.amount - repayments.reduce((sum, r) => sum + r.amount, 0));

/** What starting the debt did to the account: borrowed money comes in, lent money goes out. */
export const debtEffect = (debt: Debt): Paisa =>
  debt.direction === 'owe' ? debt.amount : -debt.amount;

/** What a repayment did to the account, interest included. */
export const repaymentEffect = (direction: DebtRow['direction'], paid: Paid): Paisa =>
  (paid.amount + paid.interest) * (direction === 'owe' ? -1 : 1);

/** Money owed to the owner less money the owner owes. */
export const netDebts = (
  debts: readonly { direction: DebtRow['direction']; outstanding: Paisa }[],
): Paisa => debts.reduce((sum, d) => sum + (d.direction === 'lent' ? 1 : -1) * d.outstanding, 0);
