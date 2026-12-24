export const ACCOUNT_TYPES = [
  'cash',
  'bank',
  'savings',
  'wallet',
  'investment',
  'credit_card',
  'other',
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Cash',
  bank: 'Bank',
  savings: 'Savings',
  wallet: 'Digital wallet',
  investment: 'Investment',
  credit_card: 'Credit card',
  other: 'Other',
};

/** Whole paisa (1 rupee = 100). Never a decimal. */
export type Paisa = number;

export type AccountRow = {
  id: string;
  name: string;
  type: AccountType;
  institution: string | null;
  currency: string;
  /** Negative when money was owed (a credit card). */
  opening_balance: Paisa;
  notes: string | null;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type Direction = 'income' | 'expense';

/** One of the owner's own categories; the built-in ones are in `categories.ts`. */
export type CategoryRow = {
  id: string;
  direction: Direction;
  name: string;
  /** The key of the built-in category it sits under, if any. */
  parent: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

/** What the owner enters; an adjustment only comes from correcting a balance. */
export const ENTRY_TYPES = ['expense', 'income', 'transfer', 'refund'] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];
export type TransactionType = EntryType | 'adjustment';

export const TYPE_LABELS: Record<TransactionType, string> = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
  refund: 'Refund',
  adjustment: 'Balance correction',
};

export type TransactionRow = {
  id: string;
  type: TransactionType;
  /** Above zero, except a correction that lowers a balance. */
  amount: Paisa;
  account_id: string;
  to_account_id: string | null;
  /** The day it happened, as a local calendar day. */
  day: string;
  time: string | null;
  /** A built-in category's key… */
  category: string | null;
  /** …or one of the owner's own. Exactly one is set, except on transfers and corrections. */
  category_id: string | null;
  party: string | null;
  notes: string | null;
  /** JSON list of words. */
  tags: string | null;
  /** The bill it paid, if any. */
  recurring_id: string | null;
  /** Its receipt in Documents, if any. */
  document_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

/** How a bill, debt or document reminds. Matches the columns of the same names. */
type Remind = {
  remind: 0 | 1;
  remind_before: number;
  alert_style: 'notification' | 'alarm';
  remind_time: string;
};
type Row = { id: string; created_at: string; updated_at: string; deleted_at: string | null };

/** A bill, subscription, salary or any money that repeats. */
export type BillRow = Row &
  Remind & {
    name: string;
    type: 'income' | 'expense' | 'transfer';
    amount: Paisa;
    account_id: string;
    to_account_id: string | null;
    category: string | null;
    category_id: string | null;
    notes: string | null;
    /** JSON RecurrenceRule. */
    recurrence: string;
    /** Repeats are counted from here, so "the 31st" survives short months. */
    first_due: string;
    next_due: string;
    end_day: string | null;
    paused_at: string | null;
  };

export type SplitRow = Row & {
  transaction_id: string;
  category: string | null;
  category_id: string | null;
  amount: Paisa;
};

export type BudgetRow = Row & {
  name: string | null;
  /** Neither set: all spending. */
  category: string | null;
  category_id: string | null;
  amount: Paisa;
  period: 'month' | 'custom';
  calendar: 'ad' | 'bs';
  start_day: string;
  end_day: string | null;
  rollover: 0 | 1;
  /** Warn once this much of it is spent; null for never. */
  alert_percent: number | null;
  archived_at: string | null;
};

export type SavingsGoalRow = Row & {
  name: string;
  target_amount: Paisa;
  target_day: string | null;
  /** Where it's kept. Only a label: contributions move no balance. */
  account_id: string | null;
  notes: string | null;
  finished_at: string | null;
  archived_at: string | null;
};
export type ContributionRow = Row & {
  goal_id: string;
  /** Below zero when money was taken back out. */
  amount: Paisa;
  day: string;
  notes: string | null;
};

export type DebtDirection = 'owe' | 'lent';
export type DebtRow = Row &
  Remind & {
    direction: DebtDirection;
    person_id: string | null;
    party: string;
    amount: Paisa;
    day: string;
    due_day: string | null;
    /** Yearly interest in hundredths of a percent, as information only. */
    interest_bp: number | null;
    /** The account the money went into or came out of, if any. */
    account_id: string | null;
    notes: string | null;
    closed_at: string | null;
  };
export type RepaymentRow = Row & {
  debt_id: string;
  /** Paid off the debt itself… */
  amount: Paisa;
  /** …and interest on top, which is a real expense or income. */
  interest: Paisa;
  day: string;
  account_id: string | null;
  notes: string | null;
};
