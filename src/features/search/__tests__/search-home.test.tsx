import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createAccount } from '@/features/money/data/accounts-repo';
import { createTransaction } from '@/features/money/data/transactions-repo';
import { accountInputSchema, transactionInputSchema } from '@/features/money/domain/schema';
import { createPerson } from '@/features/people/data/people-repo';
import { personInputSchema } from '@/features/people/domain/schema';
import { addReminder, listReminders } from '@/features/plan/data/reminders-repo';
import { createTask, listOpenTasks } from '@/features/plan/data/tasks-repo';
import { taskInputSchema } from '@/features/plan/domain/schema';
import {
  createBookmark,
  createJournalEntry,
  createMemory,
  createNote,
} from '@/features/vault/data/vault-repo';
import {
  bookmarkInputSchema,
  journalInputSchema,
  memoryInputSchema,
  noteInputSchema,
} from '@/features/vault/domain/schema';
import { getAppDb } from '@/lib/db/app-db';
import { addDays, todayLocal } from '@/lib/time';

import { files } from '../../../../jest/files-fake';
import { buildSearchIndex, searchIndex } from '../data/search-index';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

const today = todayLocal();
const settle = () => act(async () => {});
const press = async (role: 'button', name: string | RegExp) => {
  await fireEvent.press(screen.getByRole(role, { name }));
  await settle();
};

const goHome = async () => {
  await act(async () => router.navigate('/'));
  await settle();
};

/** Something of most kinds, each with the word "Pokhara" in it. */
async function seed() {
  const db = getAppDb();
  const task = await createTask(
    db,
    taskInputSchema.parse({ title: 'Book Pokhara bus', due_date: addDays(today, 2) }),
  );
  await addReminder(db, task.id, new Date(Date.now() + 3_600_000));
  const bank = await createAccount(
    db,
    accountInputSchema.parse({ name: 'Pokhara savings', opening: '1000' }),
  );
  await createTransaction(
    db,
    transactionInputSchema(today).parse({
      type: 'expense',
      amount: '1500',
      day: today,
      category: 'food',
      account_id: bank.id,
      notes: 'Lunch in Pokhara',
    }),
  );
  await createPerson(db, personInputSchema(today).parse({ name: 'Sita', notes: 'From Pokhara' }));
  await createNote(
    db,
    noteInputSchema.parse({
      title: 'Packing',
      body: 'For Pokhara',
      collection_id: null,
      tags: 'trip',
      note_ids: [],
    }),
  );
  await createJournalEntry(
    db,
    { kind: 'day', calendar: 'ad' },
    journalInputSchema(today).parse({
      day: today,
      title: null,
      body: 'Dreamt of Pokhara',
      mood: 4,
      tags: '',
    }),
  );
  await createMemory(
    db,
    memoryInputSchema(today).parse({
      title: 'Paragliding',
      description: null,
      day: today,
      location: 'Pokhara',
      person_ids: [],
      document_ids: [],
      note_ids: [],
      tags: '',
    }),
  );
  await createBookmark(
    db,
    bookmarkInputSchema.parse({
      url: 'example.com/pokhara',
      title: null,
      description: null,
      collection_id: null,
      tags: '',
      notes: null,
    }),
  );
}

beforeEach(async () => {
  files.reset();
  await renderRouter('./src/app', { initialUrl: '/people' });
  await settle();
  await seed();
});

describe('Search everything', () => {
  it('finds each kind by its words, tags and amounts', async () => {
    const index = await buildSearchIndex(getAppDb(), 'ad');
    const groups = (typed: string) => searchIndex(index, typed).map((g) => g.group);
    expect(groups('pokhara')).toEqual([
      'Tasks',
      'People',
      'Transactions',
      'Accounts, bills and debts',
      'Notes',
      'Journal',
      'Memories',
      'Bookmarks',
    ]);
    expect(groups('#trip')).toEqual(['Notes']);
    expect(groups('1500 lunch')).toEqual(['Transactions']);
    expect(groups('  ')).toEqual([]);
    expect(groups('nowhere')).toEqual([]);
  });

  it('opens what it found, from Home', async () => {
    await goHome();
    await press('button', 'Search everything');
    await fireEvent.changeText(screen.getByLabelText('Search everything'), 'packing');
    expect(await screen.findByRole('header', { name: 'Notes (1)' })).toBeOnTheScreen();
    await press('button', /^Packing/);
    expect(screen.getByText('For Pokhara')).toBeOnTheScreen();
  });
});

describe('Home', () => {
  it('shows what’s coming and what’s recent, and keeps the journal’s words private', async () => {
    await goHome();
    for (const name of [
      'Next 7 days',
      'Next reminders',
      'Recent notes',
      'Recent journal entries',
    ]) {
      expect(screen.getByRole('header', { name })).toBeOnTheScreen();
    }
    expect(screen.queryByText(/Dreamt of/)).toBeNull();
    expect(screen.queryByRole('header', { name: 'Budgets' })).toBeNull();
  });

  it('hides and moves blocks', async () => {
    await goHome();
    await press('button', 'Change what Home shows');
    expect(screen.getByRole('button', { name: 'Move Quick add up' })).toBeDisabled();
    await press('button', 'Move Today’s tasks up');
    expect(screen.getByRole('button', { name: 'Move Today’s tasks up' })).toBeDisabled();
    await fireEvent(screen.getByLabelText('Show Recent notes'), 'valueChange', false);
    await act(async () => router.back());
    await settle();
    expect(screen.queryByRole('header', { name: 'Recent notes' })).toBeNull();
    expect(screen.getByRole('header', { name: 'Recent journal entries' })).toBeOnTheScreen();
  });

  it('adds a task with a reminder in it', async () => {
    await goHome();
    await press('button', 'Add reminder');
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Call the bank');
    await press('button', 'Add task');
    const task = (await listOpenTasks(getAppDb())).find((t) => t.title === 'Call the bank');
    const reminders = await listReminders(getAppDb(), task!.id);
    expect(reminders).toHaveLength(1);
    expect(Date.parse(reminders[0].fire_at)).toBeGreaterThan(Date.now());
  });
});

it('exports everything from Profile and leaves no copy behind', async () => {
  await goHome();
  await press('button', 'Profile');
  await press('button', 'Export everything');
  await press('button', 'Export transactions for Excel');
  const shared = files.shared as { name: string; content: string }[];
  expect(shared.map((f) => f.name)).toEqual([
    `Rishav App ${today}.json`,
    `Transactions ${today}.csv`,
  ]);
  expect(JSON.parse(shared[0].content).tables.notes).toHaveLength(1);
  expect(files.onPhone()).toEqual([]);
});
