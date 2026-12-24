import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { getAppDb } from '@/lib/db/app-db';
import { todayLocal } from '@/lib/time';

import { createAccount, listAccounts } from '../data/accounts-repo';
import { allCategories } from '../data/categories-repo';
import { createTransaction, listTransactions } from '../data/transactions-repo';
import {
  accountInputSchema,
  transactionInputSchema,
  type AccountInput,
  type TransactionInput,
} from '../domain/schema';
import { accountHref, categoriesHref, transactionsHref } from '../routes';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

const settle = () => act(async () => {});
const go = async (href: Parameters<typeof router.push>[0]) => {
  await act(async () => router.push(href));
  await settle();
};
const press = async (role: 'button' | 'radio', name: string | RegExp) => {
  await fireEvent.press(screen.getByRole(role, { name }));
  await settle();
};
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

const account = (input: Partial<AccountInput>) =>
  createAccount(getAppDb(), accountInputSchema.parse({ name: 'Bank', opening: '1000', ...input }));
const transaction = (input: Partial<TransactionInput> & { account_id: string }) =>
  createTransaction(
    getAppDb(),
    transactionInputSchema(todayLocal()).parse({
      type: 'expense',
      amount: '100',
      day: todayLocal(),
      category: 'food',
      ...input,
    }),
  );

/** Opens Plan first, so the money pages load what was seeded. */
async function start() {
  await renderRouter('./src/app', { initialUrl: '/plan' });
  await settle();
}

describe('Money screens', () => {
  it('goes from nothing to an account and an expense', async () => {
    await renderRouter('./src/app', { initialUrl: '/money' });
    await settle();
    expect(screen.getByText('No money tracked yet')).toBeOnTheScreen();

    await press('button', 'Add an account');
    await press('button', 'Add account');
    expect(screen.getByText('Give the account a name.')).toBeOnTheScreen();
    await type('Name', 'Wallet');
    await press('radio', 'Cash');
    await type('Starting balance (NPR)', '1,25,000');
    await press('button', 'Add account');
    expect(screen.getByLabelText('Total balance NPR 1,25,000')).toBeOnTheScreen();

    await press('button', 'Add a transaction');
    await press('button', 'Save');
    expect(screen.getByText('Enter an amount.')).toBeOnTheScreen();
    expect(screen.getByText('Choose a category.')).toBeOnTheScreen();
    await type('Amount (NPR)', '250.50');
    await press('radio', 'Dining');
    expect(screen.getByRole('button', { name: 'Change category, now Dining' })).toBeOnTheScreen();
    await press('button', 'Save');

    expect(await listTransactions(getAppDb())).toMatchObject([
      { type: 'expense', amount: 25050, category: 'dining', account_name: 'Wallet' },
    ]);
    expect(screen.getByLabelText('Total balance NPR 1,24,749.50')).toBeOnTheScreen();
    expect(screen.getByLabelText('Spending NPR 250.50')).toBeOnTheScreen();
  });

  it('moves money between accounts without calling it income or spending', async () => {
    await start();
    const bank = await account({});
    await account({ name: 'Cash', type: 'cash', opening: '' });
    await go(accountHref(bank.id));
    await press('button', 'Transfer');
    await type('Amount (NPR)', '400');
    await press('button', 'Save');
    expect(screen.getByText('Choose where the money goes.')).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Cash' }).at(-1)!);
    await press('button', 'Save');
    const balances = (await listAccounts(getAppDb())).map((a) => [a.name, a.balance]).sort();
    expect(balances).toEqual([
      ['Bank', 60000],
      ['Cash', 40000],
    ]);
    expect(screen.getByRole('button', { name: /Bank to Cash, −NPR 400$/ })).toBeOnTheScreen();

    await go('/money');
    expect(screen.getByLabelText('Income NPR 0')).toBeOnTheScreen();
    expect(screen.getByLabelText('Spending NPR 0')).toBeOnTheScreen();
    expect(screen.getByLabelText('Total balance NPR 1,000')).toBeOnTheScreen();
  });

  it('corrects a balance, and refuses to delete a used account', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await start();
    const bank = await account({});
    await go(accountHref(bank.id));
    await press('button', 'Correct the balance');
    await press('button', 'Correct');
    expect(screen.getByText('Enter an amount. Type 0 if it’s empty.')).toBeOnTheScreen();
    await type('What’s really in it? (NPR)', '900');
    await press('button', 'Correct');
    expect((await listAccounts(getAppDb()))[0].balance).toBe(90000);

    await press('button', 'Edit Bank');
    await press('button', 'Delete account');
    const buttons = alert.mock.calls[0][2]!;
    await act(async () => buttons.find((b) => b.text === 'Delete')!.onPress!());
    await settle();
    expect(alert).toHaveBeenLastCalledWith('Not changed', expect.stringContaining('Archive it'));
    expect(await listAccounts(getAppDb())).toHaveLength(1);
    alert.mockRestore();
  });

  it('edits a transaction, then deletes it', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await start();
    const bank = await account({});
    await transaction({ account_id: bank.id, party: 'Bhatbhateni' });
    await go(transactionsHref());
    await press('button', /^Bhatbhateni, Food and groceries · Bank, −NPR 100$/);
    await type('Amount (NPR)', '150');
    await press('button', 'Save changes');
    expect((await listTransactions(getAppDb()))[0].amount).toBe(15000);

    await press('button', /^Bhatbhateni.*150$/);
    await press('button', 'Delete');
    await act(async () => alert.mock.calls[0][2]!.find((b) => b.text === 'Delete')!.onPress!());
    await settle();
    expect(await screen.findByText('Nothing for this month.')).toBeOnTheScreen();
    alert.mockRestore();
  });

  it('searches every month and filters by category', async () => {
    await start();
    const bank = await account({});
    await transaction({ account_id: bank.id, party: 'Old shop', day: '2020-01-05' });
    await transaction({ account_id: bank.id, party: 'Bus', category: 'transport' });
    await transaction({ account_id: bank.id, party: 'Big Mart' });
    await go(transactionsHref());
    expect(screen.queryByText('Old shop')).toBeNull();
    await press('radio', 'Transport');
    expect(screen.getByText('Bus')).toBeOnTheScreen();
    expect(screen.queryByText('Big Mart')).toBeNull();
    await press('radio', 'All categories');
    await type('Search', 'old food');
    await settle();
    expect(screen.getByText('Old shop')).toBeOnTheScreen();
    expect(screen.queryByText('Big Mart')).toBeNull();
  });

  it('adds the owner’s own category under a built-in one', async () => {
    await start();
    await go(categoriesHref);
    await press('button', 'Add spending category');
    await type('Name', 'Momo');
    await press('radio', 'Dining');
    await press('button', 'Add category');
    expect(await allCategories(getAppDb())).toMatchObject([
      { name: 'Momo', parent: 'dining', direction: 'expense' },
    ]);
    expect(screen.getByRole('button', { name: 'Momo, Under Dining' })).toBeOnTheScreen();
  });

  it('Home shows this month and adds to it', async () => {
    await start();
    const bank = await account({});
    await transaction({ account_id: bank.id });
    await go('/');
    expect(screen.getByRole('header', { name: 'Money this month' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Overspent NPR 100')).toBeOnTheScreen();
    await press('button', 'Add income');
    await type('Amount (NPR)', '500');
    await press('radio', 'Salary');
    await press('button', 'Save');
    expect(screen.getByLabelText('Left NPR 400')).toBeOnTheScreen();
  });
});
