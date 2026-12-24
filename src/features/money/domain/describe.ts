import { readList } from '@/lib/tags';

import { formatMoney, formatSigned } from './amount';
import { categoryInfo } from './categories';
import { effectOn } from './totals';
import { TYPE_LABELS, type CategoryRow, type TransactionRow } from './types';

type Own = ReadonlyMap<string, Pick<CategoryRow, 'name' | 'parent'>>;
type Item = TransactionRow & {
  account_name: string;
  to_account_name: string | null;
  parts: string;
};

/** Its category, or one per part when it's split. */
export function categoriesOf(tx: Pick<Item, 'category' | 'category_id' | 'parts'>, own: Own) {
  const parts = JSON.parse(tx.parts) as Pick<Item, 'category' | 'category_id'>[];
  return (parts.length > 0 ? parts : [tx]).flatMap((p) => categoryInfo(p, own) ?? []);
}

/** What a transaction row says. Inside one account's page, amounts are that account's. */
export function describe(tx: Item, own: Own, accountId?: string) {
  const names = [...new Set(categoriesOf(tx, own).map((c) => c.name))];
  const category = names.join(', ') || TYPE_LABELS[tx.type];
  const where =
    tx.type === 'transfer' ? `${tx.account_name} to ${tx.to_account_name}` : tx.account_name;
  const kind = tx.type === 'refund' ? `Refund, ${category}` : category;
  const change =
    tx.type === 'transfer' && !accountId ? 0 : effectOn(tx, accountId ?? tx.account_id);
  return {
    title: tx.party ?? kind,
    detail: [tx.party ? kind : null, where, ...readList(tx.tags).map((t) => `#${t}`)]
      .filter(Boolean)
      .join(' · '),
    // Between the owner's own accounts, money neither arrives nor leaves.
    amount: tx.type === 'transfer' && !accountId ? formatMoney(tx.amount) : formatSigned(change),
    incoming: change > 0,
  };
}

/** Whether a transaction matches typed words: who, category, account, notes or amount. */
export function matches(tx: Item, own: Own, typed: string): boolean {
  const words = typed.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const amount = formatMoney(Math.abs(tx.amount));
  const text = [
    tx.party,
    tx.notes,
    ...categoriesOf(tx, own).flatMap((c) => [c.name, c.rootName]),
    ...readList(tx.tags),
    TYPE_LABELS[tx.type],
    tx.account_name,
    tx.to_account_name,
    amount,
    amount.replace(/,/g, ''),
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase();
  return words.every((w) => text.includes(w));
}
