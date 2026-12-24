import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';

import { createAccount } from '@/features/money/data/accounts-repo';
import { createTransaction, getTransaction } from '@/features/money/data/transactions-repo';
import { accountInputSchema, transactionInputSchema } from '@/features/money/domain/schema';
import { transactionHref } from '@/features/money/routes';
import { getAppDb } from '@/lib/db/app-db';
import { todayLocal } from '@/lib/time';

import { files } from '../../../../jest/files-fake';
import { supabaseFake } from '../../../../jest/supabase-fake';
import { listDocuments, listFolders } from '../data/documents-repo';

jest.mock('expo-sqlite/kv-store', () => {
  const kept = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItemSync: (key: string) => kept.get(key) ?? null,
      setItemAsync: async (key: string, value: string) => void kept.set(key, value),
    },
  };
});
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

const settle = () => act(async () => {});
const press = async (role: 'button' | 'radio', name: string | RegExp) => {
  await fireEvent.press(screen.getByRole(role, { name }));
  await settle();
};
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
const open = async (url: string) => {
  await renderRouter('./src/app', { initialUrl: url });
  await settle();
};

let alert: jest.SpyInstance;
beforeEach(() => {
  supabaseFake.reset();
  files.reset();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => alert.mockRestore());

async function addPassport() {
  await open('/documents');
  await press('button', 'Add a document');
  files.choose({ name: 'my_passport.pdf', mimeType: 'application/pdf' });
  await press('button', 'Choose a file');
  expect(screen.getByLabelText('Name').props.value).toBe('my passport');
  await type('Name', 'Passport');
  await press('radio', 'Identity');
  await type('Tags (optional)', 'travel');
  await press('button', 'Save document');
}

describe('Documents screens', () => {
  it('adds a document, finds it, opens it and shares a copy', async () => {
    await addPassport();
    const [doc] = await listDocuments(getAppDb());
    expect(doc).toMatchObject({ name: 'Passport', category: 'identity', tags: '["travel"]' });
    expect(supabaseFake.files()).toEqual([doc.storage_path]);
    // Nothing of it stays on the phone.
    expect(files.onPhone()).toEqual([]);

    await type('Search', 'visa');
    expect(await screen.findByText('Nothing found.')).toBeOnTheScreen();
    await type('Search', 'TRAV');
    await fireEvent.press(await screen.findByRole('button', { name: /^Passport, Identity · PDF/ }));
    await settle();
    await press('button', 'Open');
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith(
      `https://files.example/${doc.storage_path}?for=60`,
    );
    await press('button', 'Share or save a copy');
    expect(files.shared.map((f: { name: string }) => f.name)).toEqual(['Passport.pdf']);
    expect(files.onPhone()).toEqual([]);
  });

  it('says so when an upload fails, and keeps what was typed', async () => {
    await open('/documents');
    await press('button', 'Add a document');
    files.choose({ name: 'x.pdf', mimeType: 'application/pdf' });
    await press('button', 'Choose a file');
    await type('Name', 'Lease');
    supabaseFake.failTableCalls('Network request failed');
    await press('button', 'Save document');
    expect(screen.getByText(/The file wasn’t uploaded/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Name').props.value).toBe('Lease');
    expect(await listDocuments(getAppDb())).toEqual([]);
  });

  it('refuses a file it can’t keep', async () => {
    await open('/documents');
    await press('button', 'Add a document');
    files.choose({ name: 'app.exe', mimeType: 'application/octet-stream' });
    await press('button', 'Choose a file');
    expect(alert).toHaveBeenLastCalledWith('That didn’t work', expect.stringMatching(/^Use a PDF/));
    expect(files.onPhone()).toEqual([]);
  });

  it('moves to the trash, puts back, and deletes for good', async () => {
    await addPassport();
    await press('button', /^Passport/);
    await press('button', 'Move to trash');
    expect(await listDocuments(getAppDb())).toEqual([]);
    await press('button', 'Trash (1)');
    await press('button', /^Passport/);
    await press('button', 'Put it back');
    expect(await listDocuments(getAppDb())).toHaveLength(1);
    await press('button', 'Move to trash');
    await press('button', /^Passport/);
    await press('button', 'Delete for good');
    const buttons = alert.mock.calls.at(-1)![2];
    await act(async () => buttons.find((b: { text: string }) => b.text === 'Delete').onPress());
    await settle();
    expect(supabaseFake.files()).toEqual([]);
  });

  it('files a document in a new folder', async () => {
    await addPassport();
    await press('button', 'New folder');
    await type('Name', 'Travel papers');
    await press('button', 'Add folder');
    expect(await listFolders(getAppDb())).toMatchObject([{ name: 'Travel papers' }]);
    await press('button', /^Passport/);
    await press('button', 'Edit Passport');
    await press('radio', 'Travel papers');
    await press('button', 'Save changes');
    expect((await listDocuments(getAppDb()))[0].folder_name).toBe('Travel papers');
  });

  it('attaches a receipt to a transaction', async () => {
    await open('/plan');
    const db = getAppDb();
    const { id: account_id } = await createAccount(db, accountInputSchema.parse({ name: 'Bank' }));
    const tx = await createTransaction(
      db,
      transactionInputSchema(todayLocal()).parse({
        type: 'expense',
        amount: '10',
        account_id,
        day: todayLocal(),
        category: 'food',
      }),
    );
    await act(async () => router.push(transactionHref(tx.id)));
    await settle();
    await press('button', 'Attach a receipt');
    files.choose({ name: 'IMG_1.jpg', mimeType: 'image/jpeg' });
    await press('button', 'Take a photo');
    await press('button', 'Save document');
    const [doc] = await listDocuments(db);
    expect((await getTransaction(db, tx.id))?.document_id).toBe(doc.id);
    expect(screen.getByRole('button', { name: 'Receipt' })).toBeOnTheScreen();
  });
});
