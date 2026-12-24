import { createAccount } from '@/features/money/data/accounts-repo';
import { createTransaction } from '@/features/money/data/transactions-repo';
import { accountInputSchema, transactionInputSchema } from '@/features/money/domain/schema';
import { createTask, deleteTask } from '@/features/plan/data/tasks-repo';
import { taskInputSchema } from '@/features/plan/domain/schema';
import { migrations } from '@/lib/db/migrations';
import { SYNCED_TABLES } from '@/lib/sync/outbox';

import { createTestDb } from '../../../../jest/sqlite-node';
import { cell, decimal, exportEverything, exportTransactions } from '../export-data';

const day = '2026-12-20';
const parse = (input: object) =>
  transactionInputSchema('2026-12-24').parse({
    type: 'expense',
    amount: '100',
    day,
    category: 'food',
    ...input,
  });

describe('export', () => {
  it('holds every table, without what was deleted', async () => {
    const db = await createTestDb(migrations);
    await createTask(db, taskInputSchema.parse({ title: 'Keep' }));
    const gone = await createTask(db, taskInputSchema.parse({ title: 'Gone' }));
    await deleteTask(db, gone.id);
    const out = JSON.parse(await exportEverything(db));
    expect(Object.keys(out.tables)).toEqual([...SYNCED_TABLES]);
    expect(out.tables.tasks).toMatchObject([{ title: 'Keep' }]);
  });

  it('writes transactions for a spreadsheet, a split one part by part', async () => {
    const db = await createTestDb(migrations);
    const bank = await createAccount(
      db,
      accountInputSchema.parse({ name: 'Bank', opening: '1000' }),
    );
    await createTransaction(
      db,
      parse({
        account_id: bank.id,
        amount: '250.50',
        party: 'Bhatbhateni, Naxal',
        splits: [
          { category: 'food', amount: '200' },
          { category: 'shopping', amount: '50.50' },
        ],
      }),
    );
    const lines = (await exportTransactions(db)).split('\r\n');
    expect(lines[0]).toBe('\uFEFFDay,Type,Amount (NPR),Category,Account,To account,Who,Notes,Tags');
    expect(lines).toHaveLength(4);
    expect(lines[1]).toContain('2026-12-20,Expense,-200.00,');
    expect(lines[1]).toContain(',Bank,,"Bhatbhateni, Naxal",');
    expect(lines[2]).toContain('-50.50');
  });

  it('never lets text run as a formula, and writes paisa exactly', () => {
    expect(cell('=1+1')).toBe("'=1+1");
    expect(cell('@x, "y"')).toBe('"\'@x, ""y"""');
    expect(cell('चिया')).toBe('चिया');
    expect(cell(null)).toBe('');
    expect([5, 100, -123450, 0].map(decimal)).toEqual(['0.05', '1.00', '-1234.50', '0.00']);
  });
});
