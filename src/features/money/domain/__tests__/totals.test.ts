import { balances, summarise, totalBalance } from '../totals';
import type { TransactionType } from '../types';

const tx = (
  type: TransactionType,
  amount: number,
  account_id: string,
  extra: { to?: string; category?: string; own?: string } = {},
) => ({
  type,
  amount,
  account_id,
  to_account_id: extra.to ?? null,
  category: extra.category ?? null,
  category_id: extra.own ?? null,
});
const own = new Map([
  ['momo', { name: 'Momo', parent: 'dining' }],
  ['dog', { name: 'Dog food', parent: null }],
]);

// A month worked out by hand, in paisa.
const month = [
  tx('income', 5_000_000, 'bank', { category: 'salary' }),
  tx('transfer', 1_000_000, 'bank', { to: 'cash' }),
  tx('expense', 120_050, 'cash', { category: 'food' }),
  tx('expense', 30_000, 'cash', { category: 'dining' }),
  tx('expense', 20_025, 'cash', { own: 'momo' }),
  tx('expense', 10_000, 'card', { own: 'dog' }),
  tx('refund', 20_050, 'cash', { category: 'food' }),
  tx('adjustment', -500, 'cash'),
];
const accounts = [
  { id: 'bank', opening_balance: 200_000 },
  { id: 'cash', opening_balance: 0 },
  { id: 'card', opening_balance: -40_000 },
];

describe('balances', () => {
  it('match a month worked out by hand', () => {
    expect(Object.fromEntries(balances(accounts, month))).toEqual({
      bank: 4_200_000,
      cash: 849_475,
      card: -50_000,
    });
  });

  it('always add up, whatever happens', () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const ids = ['bank', 'cash', 'card'];
    const types = ['income', 'expense', 'transfer', 'refund', 'adjustment'] as const;
    const many = Array.from({ length: 5000 }, () => {
      const type = types[rnd(5)];
      const at = rnd(3);
      const amount = (rnd(99_999_999) + 1) * (type === 'adjustment' && rnd(2) ? -1 : 1);
      if (type === 'transfer') return tx(type, amount, ids[at], { to: ids[(at + 1) % 3] });
      return tx(type, amount, ids[at], type === 'adjustment' ? {} : { category: 'food' });
    });
    const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
    const s = summarise(many, own);
    const corrections = sum(many.filter((t) => t.type === 'adjustment').map((t) => t.amount));
    const end = sum([...balances(accounts, many).values()]);
    expect(end).toBe(sum(accounts.map((a) => a.opening_balance)) + s.left + corrections);
    expect(Number.isSafeInteger(end)).toBe(true);
  });
});

describe('summarise', () => {
  it('counts only income, expenses and refunds, with subcategories in their parent', () => {
    expect(summarise(month, own)).toEqual({
      income: 5_000_000,
      spending: 160_025,
      left: 4_839_975,
      byCategory: [
        { root: 'food', name: 'Food and groceries', amount: 100_000 },
        { root: 'dining', name: 'Dining', amount: 50_025 },
        { root: 'dog', name: 'Dog food', amount: 10_000 },
      ],
    });
  });

  it('never counts transfers or corrections', () => {
    const s = summarise([tx('transfer', 900, 'a', { to: 'b' }), tx('adjustment', -900, 'a')], own);
    expect(s).toEqual({ income: 0, spending: 0, left: 0, byCategory: [] });
  });
});

it('keeps an archived account in the total until it is empty', () => {
  const at = '2026-12-24T00:00:00.000Z';
  expect(
    totalBalance([
      { archived_at: null, balance: 100 },
      { archived_at: at, balance: 50 },
      { archived_at: at, balance: 0 },
    ]),
  ).toBe(150);
});
