import { migrations } from '@/lib/db/migrations';
import { pendingCount } from '@/lib/sync/outbox';
import { accountCount, isLocalEmpty, restoreFromCloud } from '@/lib/sync/restore';
import { uploadPending } from '@/lib/sync/uploader';

import { createCloudFake } from '../../../../../jest/cloud-fake';
import { createTestDb } from '../../../../../jest/sqlite-node';
import {
  accountInputSchema,
  categoryInputSchema,
  transactionInputSchema,
} from '../../domain/schema';
import { correctBalance, createAccount, listAccounts, setArchived } from '../accounts-repo';
import { createCategory, deleteCategory } from '../categories-repo';
import { createTransaction, deleteTransaction } from '../transactions-repo';

const DAY = '2026-12-24';

it('money is backed up and comes back the same on a new phone', async () => {
  const phone = await createTestDb(migrations);
  const fake = createCloudFake();
  const bank = await createAccount(
    phone,
    accountInputSchema.parse({ name: 'Bank', opening: '5000.75' }),
  );
  const cash = await createAccount(phone, accountInputSchema.parse({ name: 'Cash', type: 'cash' }));
  const momo = await createCategory(
    phone,
    categoryInputSchema.parse({ direction: 'expense', name: 'Momo', parent: 'dining' }),
  );
  const add = (input: object) =>
    createTransaction(
      phone,
      transactionInputSchema(DAY).parse({ amount: '10.10', day: DAY, ...input }),
    );
  await add({ type: 'transfer', account_id: bank.id, to_account_id: cash.id });
  await add({ type: 'expense', account_id: cash.id, category: momo.id });
  const gone = await add({ type: 'income', account_id: bank.id, category: 'salary' });
  await deleteTransaction(phone, gone.id);
  await deleteCategory(phone, momo.id);
  await correctBalance(phone, bank.id, 100);
  await setArchived(phone, cash.id, true);

  expect((await uploadPending(phone, fake.cloud)).failed).toBeNull();
  expect(await pendingCount(phone)).toBe(0);
  expect(await accountCount(fake.cloud)).toBe(2);

  const newPhone = await createTestDb(migrations);
  expect(await isLocalEmpty(newPhone)).toBe(true);
  await restoreFromCloud(newPhone, fake.cloud);
  for (const table of ['accounts', 'categories', 'transactions']) {
    const all = `SELECT * FROM ${table} ORDER BY id`;
    expect(await newPhone.all(all)).toEqual(await phone.all(all));
  }
  expect(await listAccounts(newPhone)).toEqual(await listAccounts(phone));
});
