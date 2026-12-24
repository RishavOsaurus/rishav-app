import { categoryInfo } from './categories';
import type { AccountRow, CategoryRow, Paisa, TransactionRow } from './types';

type Movement = Pick<TransactionRow, 'type' | 'amount' | 'account_id' | 'to_account_id'>;

/** How one transaction changes one account's balance. */
export function effectOn(tx: Movement, accountId: string): Paisa {
  let effect = 0;
  if (tx.account_id === accountId) {
    // A correction carries its own sign; money spent or moved away goes down.
    effect += tx.type === 'expense' || tx.type === 'transfer' ? -tx.amount : tx.amount;
  }
  if (tx.type === 'transfer' && tx.to_account_id === accountId) effect += tx.amount;
  return effect;
}

/** Every account's balance: its opening balance plus everything that happened. */
export function balances(
  accounts: readonly Pick<AccountRow, 'id' | 'opening_balance'>[],
  transactions: readonly Movement[],
): Map<string, Paisa> {
  const out = new Map(accounts.map((a) => [a.id, a.opening_balance]));
  for (const tx of transactions) {
    const touched = tx.to_account_id ? [tx.account_id, tx.to_account_id] : [tx.account_id];
    for (const id of touched) {
      const before = out.get(id);
      if (before !== undefined) out.set(id, before + effectOn(tx, id));
    }
  }
  return out;
}

/** An archived account still counts while there's money in it, so none goes missing. */
export const countsInTotal = (a: { archived_at: string | null; balance: Paisa }) =>
  a.archived_at === null || a.balance !== 0;

export const totalBalance = (
  accounts: readonly { archived_at: string | null; balance: Paisa }[],
): Paisa => accounts.filter(countsInTotal).reduce((sum, a) => sum + a.balance, 0);

export type CategoryTotal = { root: string; name: string; amount: Paisa };
export type Summary = {
  income: Paisa;
  /** Expenses less refunds. */
  spending: Paisa;
  /** Income less spending. */
  left: Paisa;
  /** Spending per category, own subcategories counted in their parent; largest first. */
  byCategory: CategoryTotal[];
};

/**
 * Adds up a period. Transfers between the owner's accounts and balance
 * corrections are neither income nor spending (project rule 1).
 */
export function summarise(
  transactions: readonly Pick<TransactionRow, 'type' | 'amount' | 'category' | 'category_id'>[],
  own: ReadonlyMap<string, Pick<CategoryRow, 'name' | 'parent'>>,
): Summary {
  let income = 0;
  let spending = 0;
  const groups = new Map<string, CategoryTotal>();
  for (const tx of transactions) {
    if (tx.type === 'income') income += tx.amount;
    if (tx.type !== 'expense' && tx.type !== 'refund') continue;
    const amount = tx.type === 'expense' ? tx.amount : -tx.amount;
    spending += amount;
    const info = categoryInfo(tx, own);
    if (!info) continue;
    const group = groups.get(info.root) ?? { root: info.root, name: info.rootName, amount: 0 };
    groups.set(info.root, { ...group, amount: group.amount + amount });
  }
  return {
    income,
    spending,
    left: income - spending,
    byCategory: [...groups.values()]
      .filter((g) => g.amount !== 0)
      .sort((a, z) => z.amount - a.amount || a.name.localeCompare(z.name)),
  };
}
