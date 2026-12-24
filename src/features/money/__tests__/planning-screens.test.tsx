import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { getAppDb } from '@/lib/db/app-db';
import { todayLocal } from '@/lib/time';

import { createAccount, listAccounts } from '../data/accounts-repo';
import { listBills } from '../data/bills-repo';
import { createBudget } from '../data/budgets-repo';
import { listDebts } from '../data/debts-repo';
import { listSavingsGoals } from '../data/savings-repo';
import { createTransaction, listTransactions, partsOf } from '../data/transactions-repo';
import { budgetInputSchema } from '../domain/planning-schema';
import { accountInputSchema, transactionInputSchema } from '../domain/schema';
import {
  accountHref,
  billsHref,
  budgetsHref,
  debtsHref,
  newTransactionHref,
  reportsHref,
  savingsHref,
} from '../routes';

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

let bank: string;
async function start() {
  await renderRouter('./src/app', { initialUrl: '/plan' });
  await settle();
  const input = accountInputSchema.parse({ name: 'Bank', opening: '5000' });
  bank = (await createAccount(getAppDb(), input)).id;
}

describe('Money planning screens', () => {
  it('adds a bill, pays it once and moves on', async () => {
    await start();
    await go(billsHref);
    await press('button', 'Add a bill');
    await press('button', 'Add bill');
    expect(screen.getByText('Give it a name.')).toBeOnTheScreen();
    expect(screen.getByText('Enter an amount.')).toBeOnTheScreen();
    expect(screen.getByText('Choose a category.')).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Never' })).toBeNull();
    await type('Name', 'Internet');
    await type('Amount (NPR)', '1200');
    await press('radio', 'Utilities');
    await press('button', 'Add bill');

    const [bill] = await listBills(getAppDb());
    expect(bill).toMatchObject({ name: 'Internet', amount: 120000, next_due: todayLocal() });
    await press('button', /^Internet, Due Today/);
    await type('Amount paid (NPR)', '1150');
    await press('button', 'Mark as paid');

    expect(await listTransactions(getAppDb())).toMatchObject([
      { amount: 115000, recurring_id: bill.id, party: 'Internet' },
    ]);
    expect((await listBills(getAppDb()))[0].next_due > todayLocal()).toBe(true);
    expect(screen.getByRole('button', { name: /^Internet, .*NPR 1,150/ })).toBeOnTheScreen();
  });

  it('borrows, repays with interest, and shows it on the account', async () => {
    await start();
    await go(debtsHref);
    await press('button', 'Add one');
    await type('Who you owe', 'Hari');
    await type('Amount borrowed (NPR)', '1000');
    await press('radio', 'Bank');
    await press('button', 'Save');
    expect((await listAccounts(getAppDb()))[0].balance).toBe(600000);

    await press('button', /^Hari, No due day, NPR 1,000$/);
    await press('button', 'Add a repayment');
    await type('Interest on top (NPR, optional)', '50');
    await press('button', 'Save');
    expect(await listDebts(getAppDb())).toMatchObject([{ outstanding: 0 }]);
    expect((await listAccounts(getAppDb()))[0].balance).toBe(495000);
    expect(screen.getByText(/All paid back/)).toBeOnTheScreen();

    await go(accountHref(bank));
    expect(screen.getByRole('button', { name: /^Hari, Paid back/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Hari, Borrowed/ })).toBeOnTheScreen();
  });

  it('sets money aside and won’t take out more than there is', async () => {
    await start();
    await go(savingsHref);
    await press('button', 'Add a savings goal');
    await type('What for', 'Laptop');
    await type('How much (NPR)', '1000');
    await press('button', 'Add savings goal');
    await press('button', /^Laptop/);
    await type('Amount (NPR)', '400');
    await press('button', 'Set aside');
    expect((await listSavingsGoals(getAppDb()))[0].saved).toBe(40000);
    await type('Amount (NPR)', '500');
    await press('button', 'Take out');
    expect(screen.getByText('There isn’t that much in it.')).toBeOnTheScreen();
    await type('Amount (NPR)', '600');
    await press('button', 'Set aside');
    expect(screen.getByText('You reached NPR 1,000.')).toBeOnTheScreen();
    expect((await listAccounts(getAppDb()))[0].balance).toBe(500000);
  });

  it('warns when an expense passes the budget', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await start();
    await go(budgetsHref);
    await press('button', 'Set a budget');
    await type('Limit (NPR)', '1000');
    await press('button', 'Set budget');
    expect(screen.getByRole('button', { name: /^All spending.*NPR 1,000 left/ })).toBeOnTheScreen();
    await go(newTransactionHref());
    await type('Amount (NPR)', '1100');
    await press('radio', 'Food and groceries');
    await press('button', 'Save');
    expect(alert).toHaveBeenCalledWith('Over your budget', 'All spending: NPR 100 over');
    alert.mockRestore();
  });

  it('splits an expense and tags it', async () => {
    await start();
    await go(newTransactionHref());
    await type('Amount (NPR)', '100');
    await press('button', 'Split over categories');
    await type('Part 1 (NPR)', '70');
    expect(screen.getByText('NPR 30 still to divide')).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Food and groceries' })[0]);
    await settle();
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Pets' }).at(-1)!);
    await settle();
    await type('Part 2 (NPR)', '20');
    await press('button', 'Save');
    expect(screen.getByText('The parts don’t add up to the amount.')).toBeOnTheScreen();
    await type('Part 2 (NPR)', '30');
    await type('Tags (optional)', 'home');
    await press('button', 'Save');
    const [saved] = await listTransactions(getAppDb());
    expect(partsOf(saved).map((p) => [p.category, p.amount])).toEqual([
      ['food', 7000],
      ['pets', 3000],
    ]);
    expect(saved.tags).toBe('["home"]');
  });

  it('reports the year', async () => {
    await start();
    const add = (input: object) =>
      createTransaction(
        getAppDb(),
        transactionInputSchema(todayLocal()).parse({
          account_id: bank,
          day: todayLocal(),
          ...input,
        }),
      );
    await add({ type: 'income', amount: '1000', category: 'salary' });
    await add({ type: 'expense', amount: '250', category: 'food' });
    await createBudget(
      getAppDb(),
      budgetInputSchema.parse({ amount: '10', start_day: todayLocal() }),
    );
    await go(reportsHref);
    expect(screen.getByText('You kept 75% of what came in.')).toBeOnTheScreen();
    expect(screen.getAllByLabelText('Spending NPR 250')[0]).toBeOnTheScreen();
    await go('/money');
    expect(screen.getByRole('button', { name: 'Budgets, 1 over the limit' })).toBeOnTheScreen();
  });
});
