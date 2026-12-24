import type { CategoryRow, Direction, TransactionRow } from './types';

export type BuiltIn = { key: string; name: string };
type Group = { title: string; items: readonly BuiltIn[] };

const b = (key: string, name: string): BuiltIn => ({ key, name });

/**
 * The PRD's categories (§7.3, §7.4). Keys are stored with transactions, so
 * never change or reuse one; names can change. "Debt payments" is missing on
 * purpose: repaying a debt is not an expense, and comes with debts in 3b.
 */
export const BUILT_IN: Record<Direction, readonly Group[]> = {
  expense: [
    {
      title: 'Personal',
      items: [
        b('food', 'Food and groceries'),
        b('dining', 'Dining'),
        b('transport', 'Transport'),
        b('housing', 'Housing'),
        b('utilities', 'Utilities'),
        b('shopping', 'Shopping'),
        b('health', 'Health'),
        b('personal_care', 'Personal care'),
        b('entertainment', 'Entertainment'),
        b('travel', 'Travel'),
      ],
    },
    {
      title: 'Education and career',
      items: [
        b('education', 'Education'),
        b('books', 'Books'),
        b('software', 'Software'),
        b('equipment', 'Equipment'),
        b('certifications', 'Certifications'),
        b('professional', 'Professional expenses'),
      ],
    },
    {
      title: 'Financial',
      items: [
        b('interest_paid', 'Interest'),
        b('bank_charges', 'Bank charges'),
        b('taxes', 'Taxes'),
        b('insurance', 'Insurance'),
        b('investments_out', 'Investments'),
      ],
    },
    {
      title: 'Social',
      items: [
        b('family', 'Family'),
        b('gifts_given', 'Gifts'),
        b('donations', 'Donations'),
        b('pets', 'Pets'),
        b('misc', 'Miscellaneous'),
      ],
    },
  ],
  income: [
    {
      title: 'Income',
      items: [
        b('salary', 'Salary'),
        b('freelance', 'Freelance'),
        b('business', 'Business'),
        b('projects', 'Projects'),
        b('investments_in', 'Investments'),
        b('interest_earned', 'Interest'),
        b('gifts_received', 'Gifts'),
        b('refunds', 'Refunds'),
        b('other_income', 'Other'),
      ],
    },
  ],
};

const flat = (direction: Direction) => BUILT_IN[direction].flatMap((g) => g.items);
const NAMES: Record<Direction, Map<string, string>> = {
  income: new Map(flat('income').map((c) => [c.key, c.name])),
  expense: new Map(flat('expense').map((c) => [c.key, c.name])),
};

export const isBuiltIn = (direction: Direction, key: string) => NAMES[direction].has(key);
export const builtInName = (key: string): string | null =>
  NAMES.expense.get(key) ?? NAMES.income.get(key) ?? null;

export type CategoryInfo = {
  /** What the owner sees on the transaction. */
  name: string;
  /** What it adds up under: itself, or the built-in category it sits under. */
  root: string;
  rootName: string;
};

/** Names a transaction's category. `own` should include deleted ones, so history keeps its names. */
export function categoryInfo(
  tx: Pick<TransactionRow, 'category' | 'category_id'>,
  own: ReadonlyMap<string, Pick<CategoryRow, 'name' | 'parent'>>,
): CategoryInfo | null {
  if (tx.category !== null) {
    const name = builtInName(tx.category) ?? 'Other';
    return { name, root: tx.category, rootName: name };
  }
  if (tx.category_id === null) return null;
  const mine = own.get(tx.category_id);
  if (!mine) return { name: 'Other', root: tx.category_id, rootName: 'Other' };
  const parentName = mine.parent === null ? null : builtInName(mine.parent);
  if (mine.parent !== null && parentName !== null) {
    return { name: mine.name, root: mine.parent, rootName: parentName };
  }
  return { name: mine.name, root: tx.category_id, rootName: mine.name };
}
