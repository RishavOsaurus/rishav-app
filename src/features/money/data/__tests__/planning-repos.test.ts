import { listLinkReminders, isLinkAlarmLive } from '@/features/links/link-reminders';
import { migrations } from '@/lib/db/migrations';
import { restoreFromCloud } from '@/lib/sync/restore';
import { uploadPending } from '@/lib/sync/uploader';

import { createCloudFake } from '../../../../../jest/cloud-fake';
import { createTestDb } from '../../../../../jest/sqlite-node';
import { netDebts } from '../../domain/debts';
import {
  billInputSchema,
  budgetInputSchema,
  contributionInputSchema,
  debtInputSchema,
  repaymentInputSchema,
  savingsGoalInputSchema,
} from '../../domain/planning-schema';
import { accountInputSchema, transactionInputSchema } from '../../domain/schema';
import { summarise, totalBalance } from '../../domain/totals';
import { createAccount, deleteAccount, listAccounts } from '../accounts-repo';
import { createBill, getBill, payBill, setBillPaused, skipBill, updateBill } from '../bills-repo';
import { createBudget, listBudgets } from '../budgets-repo';
import { addRepayment, createDebt, deleteDebt, getDebt, listDebts } from '../debts-repo';
import { listLines, listWorth } from '../lines-repo';
import {
  addContribution,
  createSavingsGoal,
  getSavingsGoal,
  listSavingsGoals,
} from '../savings-repo';
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  partsOf,
  updateTransaction,
} from '../transactions-repo';

const TODAY = '2026-12-24';
const now = new Date('2026-12-24T06:00:00.000Z');
const tx = (input: object) =>
  transactionInputSchema(TODAY).parse({
    type: 'expense',
    amount: '100',
    day: TODAY,
    category: 'food',
    ...input,
  });
const debt = (input: object) =>
  debtInputSchema(TODAY).parse({
    direction: 'owe',
    party: 'Ram',
    amount: '1000',
    day: '2026-12-01',
    remind: true,
    ...input,
  });
const repay = (input: object) =>
  repaymentInputSchema(TODAY).parse({ amount: '0', interest: '0', day: TODAY, ...input });

let db: Awaited<ReturnType<typeof createTestDb>>;
let bank: string;
beforeEach(async () => {
  db = await createTestDb(migrations);
  const input = accountInputSchema.parse({ name: 'Bank', opening: '5000' });
  bank = (await createAccount(db, input, now)).id;
});
const balance = async () => (await listAccounts(db))[0].balance;
const month = async () => summarise(await listLines(db), new Map());
const bill = (input: object = {}) =>
  billInputSchema.parse({
    name: 'Rent',
    type: 'expense',
    amount: '1500',
    account_id: bank,
    category: 'housing',
    recurrence: { kind: 'monthly', interval: 1 },
    next_due: '2027-01-31',
    remind: true,
    ...input,
  });

describe('debts', () => {
  it('borrowing and repaying move the balance; only interest is spending', async () => {
    const d = await createDebt(db, debt({ account_id: bank }), now);
    expect(await balance()).toBe(600_000);
    expect(await month()).toMatchObject({ income: 0, spending: 0 });

    await addRepayment(
      db,
      d.id,
      repay({ amount: '400', interest: '25.50', account_id: bank }),
      now,
    );
    expect(await balance()).toBe(557_450);
    expect(await month()).toMatchObject({ income: 0, spending: 2_550 });
    expect(await getDebt(db, d.id)).toMatchObject({ outstanding: 60_000, closed_at: null });

    await addRepayment(db, d.id, repay({ amount: '600', account_id: bank }), now);
    expect((await getDebt(db, d.id))?.closed_at).not.toBeNull();
    expect((await month()).spending).toBe(2_550);

    await deleteDebt(db, d.id, now);
    expect(await balance()).toBe(500_000);
    expect((await month()).spending).toBe(0);
  });

  it('lending is the other way round, and its interest is income', async () => {
    const d = await createDebt(db, debt({ direction: 'lent', account_id: bank }), now);
    expect(await balance()).toBe(400_000);
    await addRepayment(db, d.id, repay({ amount: '100', interest: '10', account_id: bank }), now);
    expect(await balance()).toBe(411_000);
    expect(await month()).toMatchObject({ income: 1_000, spending: 0 });
  });

  it('keep their account from being deleted', async () => {
    await createDebt(db, debt({ account_id: bank }), now);
    await expect(deleteAccount(db, bank)).rejects.toThrow('in use');
  });
});

describe('bills', () => {
  it('paying records it once and keeps the 31st through short months', async () => {
    const b = await createBill(db, bill(), now);
    const pay = { due: '2027-01-31', amount: 150_000, day: TODAY };
    expect(await payBill(db, b.id, pay, now)).toMatchObject({ recurring_id: b.id, party: 'Rent' });
    expect(await payBill(db, b.id, pay, now)).toBeNull(); // a second tap
    expect(await listTransactions(db)).toHaveLength(1);
    expect((await getBill(db, b.id))?.next_due).toBe('2027-02-28');
    await skipBill(db, b.id, '2027-02-28', now);
    expect((await getBill(db, b.id))?.next_due).toBe('2027-03-31');
    expect(await listTransactions(db)).toHaveLength(1);
  });

  it('changing the amount keeps the counting; changing the day restarts it', async () => {
    const b = await createBill(db, bill(), now);
    await skipBill(db, b.id, '2027-01-31', now);
    await updateBill(db, b.id, bill({ next_due: '2027-02-28', amount: '2000' }), now);
    expect(await getBill(db, b.id)).toMatchObject({ first_due: '2027-01-31', amount: 200_000 });
    await updateBill(db, b.id, bill({ next_due: '2027-03-05' }), now);
    expect((await getBill(db, b.id))?.first_due).toBe('2027-03-05');
  });

  it('remind ahead and on the day, never with an amount, and stop when paused or paid', async () => {
    const b = await createBill(db, bill({ remind_before: 3, alert_style: 'alarm' }), now);
    const list = await listLinkReminders(db, now);
    expect(list.map((r) => [r.title, r.body, r.style])).toEqual([
      ['Rent', 'Due in 3 days', 'notification'],
      ['Rent', 'Due today', 'alarm'],
    ]);
    expect(JSON.stringify(list)).not.toMatch(/1,?500/);
    const live = () => isLinkAlarmLive(db, `bill/${b.id}`, list[1].id);
    expect(await live()).toBe(true);
    await payBill(db, b.id, { due: '2027-01-31', amount: 1, day: TODAY }, now);
    expect(await live()).toBe(false);
    await setBillPaused(db, b.id, true, now);
    expect(await listLinkReminders(db, now)).toEqual([]);
  });
});

describe('split purchases and tags', () => {
  const parts = [
    { category: 'food', amount: '70' },
    { category: 'pets', amount: '30' },
  ];
  it('count each part once, under its own category', async () => {
    const t = await createTransaction(
      db,
      tx({ account_id: bank, splits: parts, tags: 'Trip, #trip, home' }),
      now,
    );
    expect(await balance()).toBe(490_000);
    expect(await month()).toMatchObject({
      spending: 10_000,
      byCategory: [
        { root: 'food', amount: 7_000 },
        { root: 'pets', amount: 3_000 },
      ],
    });
    const read = await getTransaction(db, t.id);
    expect(partsOf(read!)).toHaveLength(2);
    expect(read?.tags).toBe('["Trip","home"]');

    await updateTransaction(db, t.id, tx({ account_id: bank, category: 'dining' }), now);
    expect((await month()).byCategory).toEqual([
      { root: 'dining', name: 'Dining', amount: 10_000 },
    ]);
    await updateTransaction(db, t.id, tx({ account_id: bank, splits: parts }), now);
    await deleteTransaction(db, t.id, now);
    expect((await month()).spending).toBe(0);
  });

  it('must add up', () => {
    const result = transactionInputSchema(TODAY).safeParse({
      type: 'expense',
      amount: '100.01',
      account_id: 'a',
      day: TODAY,
      splits: parts,
    });
    expect(result.error?.issues.map((i) => i.message)).toEqual([
      'The parts don’t add up to the amount.',
    ]);
  });
});

it('savings goals move no money and know when they’re reached', async () => {
  const g = await createSavingsGoal(
    db,
    savingsGoalInputSchema.parse({ name: 'Laptop', target_amount: '1000', account_id: bank }),
    now,
  );
  const add = async (amount: string, out = false) => {
    const { saved } = (await getSavingsGoal(db, g.id))!;
    await addContribution(
      db,
      g.id,
      contributionInputSchema(TODAY, saved).parse({ amount, out, day: TODAY }),
      now,
    );
  };
  await add('1000');
  expect((await getSavingsGoal(db, g.id))?.finished_at).not.toBeNull();
  await add('200', true);
  expect(await listSavingsGoals(db)).toMatchObject([{ saved: 80_000, finished_at: null }]);
  await expect(add('801', true)).rejects.toThrow('There isn’t that much in it.');
  expect(await balance()).toBe(500_000);
  expect((await month()).spending).toBe(0);
});

it('net worth always equals balances plus what’s owed, whatever happens', async () => {
  let seed = 11;
  const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const cash = (await createAccount(db, accountInputSchema.parse({ name: 'Cash' }), now)).id;
  const accounts = [bank, cash];
  const debts: string[] = [];
  for (let i = 0; i < 250; i++) {
    const account_id = accounts[rnd(2)];
    const amount = String(rnd(5000) + 1 + rnd(100) / 100);
    const kind = rnd(6);
    if (kind === 0) await createTransaction(db, tx({ amount, account_id }), now);
    if (kind === 1) {
      await createTransaction(
        db,
        tx({ type: 'income', category: 'salary', amount, account_id }),
        now,
      );
    }
    if (kind === 2) {
      const to_account_id = account_id === bank ? cash : bank;
      await createTransaction(db, tx({ type: 'transfer', amount, account_id, to_account_id }), now);
    }
    if (kind === 3) {
      const direction = rnd(2) ? 'owe' : 'lent';
      const d = debt({ direction, amount, account_id: rnd(3) ? account_id : null });
      debts.push((await createDebt(db, d, now)).id);
    }
    if (kind > 3 && debts.length > 0) {
      const id = debts[rnd(debts.length)];
      const input = {
        amount,
        interest: String(rnd(50) + 1),
        account_id: rnd(3) ? account_id : null,
      };
      await addRepayment(db, id, repay(input), now);
    }
  }
  const { opening, changes } = await listWorth(db);
  const worth = changes.reduce((sum, c) => sum + c.amount, opening);
  expect(worth).toBe(totalBalance(await listAccounts(db)) + netDebts(await listDebts(db)));
});

it('all of it is backed up and comes back the same', async () => {
  const fake = createCloudFake();
  await createBill(db, bill(), now);
  await createTransaction(
    db,
    tx({
      account_id: bank,
      splits: [
        { category: 'food', amount: '50' },
        { category: 'pets', amount: '50' },
      ],
    }),
    now,
  );
  await createBudget(db, budgetInputSchema.parse({ amount: '500', start_day: TODAY }), now);
  const d = await createDebt(db, debt({ due_day: '2027-02-01' }), now);
  await addRepayment(db, d.id, repay({ amount: '1000' }), now);
  expect((await uploadPending(db, fake.cloud)).failed).toBeNull();
  const other = await createTestDb(migrations);
  await restoreFromCloud(other, fake.cloud);
  expect(await listBudgets(other)).toEqual(await listBudgets(db));
  expect(await listDebts(other)).toEqual(await listDebts(db));
  expect(await listTransactions(other)).toEqual(await listTransactions(db));
  const lines = async (from: typeof db) =>
    (await listLines(from)).map((l) => JSON.stringify(l)).sort();
  expect(await lines(other)).toEqual(await lines(db));
});
