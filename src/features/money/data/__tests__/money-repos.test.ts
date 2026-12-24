import type { Db } from '@/lib/db/database';
import { migrations } from '@/lib/db/migrations';
import { monthDays } from '@/lib/calendar/month';

import { createTestDb } from '../../../../../jest/sqlite-node';
import {
  accountInputSchema,
  categoryInputSchema,
  transactionInputSchema,
  type AccountInput,
  type TransactionInput,
} from '../../domain/schema';
import {
  correctBalance,
  createAccount,
  deleteAccount,
  getAccount,
  listAccounts,
  setArchived,
  updateAccount,
} from '../accounts-repo';
import { allCategories, createCategory, deleteCategory } from '../categories-repo';
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  updateTransaction,
} from '../transactions-repo';

const TODAY = '2026-12-24';
const now = new Date('2026-12-24T06:00:00.000Z');
const parse = (input: Partial<TransactionInput> & { account_id: string }) =>
  transactionInputSchema(TODAY).parse({
    type: 'expense',
    amount: '100',
    day: TODAY,
    category: input.type === 'transfer' ? null : input.type === 'income' ? 'salary' : 'food',
    ...input,
  });
const account = (db: Db, input: Partial<AccountInput> = {}) =>
  createAccount(db, accountInputSchema.parse({ name: 'Bank', opening: '1000', ...input }), now);
const balance = async (db: Db, id: string) => (await getAccount(db, id))?.balance;
const queued = (db: Db, table: string) =>
  db.all<{ op: string; payload: string }>(
    'SELECT op, payload FROM sync_outbox WHERE entity = ? ORDER BY rowid',
    [table],
  );

let db: Awaited<ReturnType<typeof createTestDb>>;
beforeEach(async () => {
  db = await createTestDb(migrations);
});

describe('transactions', () => {
  it('change balances when added, edited and deleted', async () => {
    const bank = await account(db);
    const cash = await account(db, { name: 'Cash', type: 'cash', opening: '' });
    const spent = await createTransaction(db, parse({ account_id: bank.id, amount: '250.50' }));
    expect(await balance(db, bank.id)).toBe(74_950);

    const moved = parse({
      type: 'transfer',
      account_id: bank.id,
      to_account_id: cash.id,
      amount: '49.50',
    });
    await updateTransaction(db, spent.id, moved);
    expect(await balance(db, bank.id)).toBe(95_050);
    expect(await balance(db, cash.id)).toBe(4_950);
    expect(await getTransaction(db, spent.id)).toMatchObject({
      category: null,
      account_name: 'Bank',
      to_account_name: 'Cash',
    });

    await deleteTransaction(db, spent.id);
    expect(await balance(db, bank.id)).toBe(100_000);
    expect(await balance(db, cash.id)).toBe(0);
    expect(await listTransactions(db)).toEqual([]);
    expect((await queued(db, 'transactions')).map((q) => q.op)).toEqual([
      'insert',
      'update',
      'delete',
    ]);
  });

  it('list a whole month in either calendar, newest first', async () => {
    const bank = await account(db);
    const asar = monthDays({ cal: 'bs', year: 2083, month: 3 });
    const add = (day: string, party: string) =>
      createTransaction(db, parse({ account_id: bank.id, day, party }));
    await add(asar[0], 'first');
    await add(asar[asar.length - 1], 'last');
    await add(monthDays({ cal: 'bs', year: 2083, month: 4 })[0], 'next month');
    const list = await listTransactions(db, { from: asar[0], to: asar[asar.length - 1] });
    expect(list.map((t) => t.party)).toEqual(['last', 'first']);
  });

  it('filter by account (either side of a transfer) and type', async () => {
    const bank = await account(db);
    const cash = await account(db, { name: 'Cash' });
    await createTransaction(db, parse({ account_id: bank.id }));
    await createTransaction(
      db,
      parse({ type: 'transfer', account_id: bank.id, to_account_id: cash.id }),
    );
    expect(await listTransactions(db, { accountId: cash.id })).toHaveLength(1);
    expect(await listTransactions(db, { type: 'expense' })).toHaveLength(1);
    expect(await listTransactions(db, { limit: 1 })).toHaveLength(1);
  });
});

describe('accounts', () => {
  it('store what is owed on a credit card below zero', async () => {
    const card = await account(db, { name: 'Visa', type: 'credit_card', opening: '500' });
    expect(await balance(db, card.id)).toBe(-50_000);
  });

  it('correct a balance with one entry, and none when it already matches', async () => {
    const bank = await account(db);
    await correctBalance(db, bank.id, 90_000, now);
    await correctBalance(db, bank.id, 90_000, now);
    expect(await balance(db, bank.id)).toBe(90_000);
    const list = await listTransactions(db);
    expect(list.map((t) => [t.type, t.amount, t.category])).toEqual([
      ['adjustment', -10_000, null],
    ]);
  });

  it('can be archived but not deleted once used, even as a transfer’s target', async () => {
    const bank = await account(db);
    const cash = await account(db, { name: 'Cash' });
    const move = await createTransaction(
      db,
      parse({ type: 'transfer', account_id: bank.id, to_account_id: cash.id }),
    );
    await expect(deleteAccount(db, cash.id)).rejects.toThrow('Archive it instead');
    await setArchived(db, bank.id, true, now);
    expect((await listAccounts(db)).map((a) => a.name)).toEqual(['Cash', 'Bank']);
    await deleteTransaction(db, move.id);
    await deleteAccount(db, cash.id);
    expect((await listAccounts(db)).map((a) => a.name)).toEqual(['Bank']);
  });

  it('keep their history when edited, and are backed up whole', async () => {
    const bank = await account(db);
    await createTransaction(db, parse({ account_id: bank.id }));
    const data = accountInputSchema.parse({ name: 'Nabil', type: 'savings', opening: '2000' });
    await updateAccount(db, bank.id, data, now);
    expect(await getAccount(db, bank.id)).toMatchObject({ name: 'Nabil', balance: 190_000 });
    const last = (await queued(db, 'accounts')).at(-1)!;
    expect(JSON.parse(last.payload)).toMatchObject({ opening_balance: 200_000, currency: 'NPR' });
  });
});

describe('the owner’s categories', () => {
  it('are used by id and keep their name in history after being deleted', async () => {
    const bank = await account(db);
    const momo = await createCategory(
      db,
      categoryInputSchema.parse({ direction: 'expense', name: 'Momo', parent: 'dining' }),
    );
    const spent = await createTransaction(db, parse({ account_id: bank.id, category: momo.id }));
    expect(await getTransaction(db, spent.id)).toMatchObject({
      category: null,
      category_id: momo.id,
    });
    await deleteCategory(db, momo.id);
    expect((await allCategories(db)).map((c) => [c.name, c.deleted_at !== null])).toEqual([
      ['Momo', true],
    ]);
  });
});

describe('what the forms refuse', () => {
  const errors = (input: object) => {
    const result = transactionInputSchema(TODAY).safeParse({
      type: 'expense',
      amount: '100',
      account_id: 'a',
      day: TODAY,
      category: 'food',
      ...input,
    });
    return result.success ? [] : result.error.issues.map((i) => i.message);
  };
  it.each([
    [{ amount: '0' }, 'Enter an amount above zero.'],
    [{ amount: 'ten' }, 'Use numbers only, like 1250 or 1250.50.'],
    [{ amount: '1.999' }, 'Use at most two digits after the point.'],
    [{ account_id: '' }, 'Choose an account.'],
    [{ category: null }, 'Choose a category.'],
    [{ day: '2026-12-25' }, 'That day hasn’t happened yet.'],
    [{ type: 'transfer' }, 'Choose where the money goes.'],
    [{ type: 'transfer', to_account_id: 'a' }, 'Choose a different account.'],
  ])('%j', (input, message) => expect(errors(input)).toEqual([message]));

  it('a name typed before switching to a transfer', () => {
    const move = parse({ type: 'transfer', account_id: 'a', to_account_id: 'b', party: 'Shop' });
    expect(move.party).toBeNull();
  });

  it('a subcategory under a category of the other kind', () => {
    const wrong = { direction: 'income', name: 'X', parent: 'food' };
    expect(categoryInputSchema.safeParse(wrong).success).toBe(false);
  });
});
