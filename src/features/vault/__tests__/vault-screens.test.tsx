import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert, Linking } from 'react-native';

import { getAppDb } from '@/lib/db/app-db';
import { todayLocal } from '@/lib/time';

import { listBookmarks, listJournal, listMemories, listNotes } from '../data/vault-repo';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

const settle = () => act(async () => {});
const press = async (role: 'button' | 'radio' | 'tab' | 'checkbox', name: string | RegExp) => {
  await fireEvent.press(screen.getByRole(role, { name }));
  await settle();
};
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

let alert: jest.SpyInstance;
beforeEach(async () => {
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await renderRouter('./src/app', { initialUrl: '/vault' });
  await settle();
});
afterEach(() => alert.mockRestore());

const answer = async (text: string) => {
  const buttons = alert.mock.calls.at(-1)![2] as { text: string; onPress?: () => void }[];
  await act(async () => buttons.find((b) => b.text === text)?.onPress?.());
  await settle();
};

describe('Vault screens', () => {
  it('writes a note, ticks its checkbox, pins it and finds it', async () => {
    await press('button', 'Write a note');
    await press('button', 'Save note');
    expect(screen.getByText('Write something first.')).toBeOnTheScreen();
    await type('Title (optional)', 'Shopping');
    await type('Note', '# List\n- [ ] milk\n- [ ] rice');
    await type('Tags (optional)', 'home');
    await press('button', 'Save note');
    await press('button', /^Shopping/);
    await press('checkbox', 'milk');
    expect(screen.getByRole('checkbox', { name: 'milk' })).toBeChecked();
    expect((await listNotes(getAppDb()))[0].body).toBe('# List\n- [x] milk\n- [ ] rice');
    await press('button', 'Pin to the top');
    expect(await listNotes(getAppDb())).toMatchObject([{ pinned: 1, tags: '["home"]' }]);
    await act(async () => router.back());
    await settle();
    await type('Search', 'nothing like it');
    expect(await screen.findByText('Nothing here.')).toBeOnTheScreen();
    await type('Search', '#home rice');
    expect(await screen.findByRole('button', { name: /^Shopping/ })).toBeOnTheScreen();
  });

  it('asks before leaving a note that isn’t saved', async () => {
    await press('button', 'Write a note');
    await type('Note', 'something long');
    await act(async () => router.back());
    await settle();
    expect(alert).toHaveBeenCalledWith(
      'Leave without saving?',
      expect.anything(),
      expect.anything(),
    );
    expect(screen.getByLabelText('Note').props.value).toBe('something long');
    await answer('Leave');
    expect(screen).toHavePathname('/vault');
    expect(await listNotes(getAppDb())).toEqual([]);
  });

  it('keeps a journal with a mood, and questions never replace what’s written', async () => {
    await press('button', 'Write about today');
    await press('radio', 'Good');
    await type('What happened', 'Walked by the lake.');
    await press('button', 'Gratitude');
    const body = screen.getByLabelText('What happened').props.value as string;
    expect(body.startsWith('Walked by the lake.\n\n## Today I’m grateful for')).toBe(true);
    await press('button', 'Save entry');
    expect(await listJournal(getAppDb())).toMatchObject([
      { kind: 'day', day: todayLocal(), mood: 4 },
    ]);
    await press('tab', 'Journal');
    expect(screen.getByText('1 day written · 1 good')).toBeOnTheScreen();
    await press('button', 'Read today’s entry');
    expect(screen.getByText('Walked by the lake.')).toBeOnTheScreen();
  });

  it('looks back on a month', async () => {
    await press('button', 'Write about today');
    await press('radio', 'Okay');
    await press('button', 'Save entry');
    await press('tab', 'Journal');
    await fireEvent.press(screen.getAllByRole('button', { name: /^Look back on/ })[0]);
    await settle();
    await type('What happened', 'A calm month.');
    await press('button', 'Save entry');
    const [month] = (await listJournal(getAppDb())).filter((e) => e.kind === 'month');
    expect(month.day).toBe(`${todayLocal().slice(0, 7)}-01`);
    expect(screen.getByRole('button', { name: /^Read your look back on/ })).toBeOnTheScreen();
  });

  it('saves a memory on the timeline', async () => {
    await press('button', 'Add a memory');
    await type('Title', 'Poon Hill');
    await type('Where (optional)', 'Myagdi');
    await press('button', 'Save memory');
    expect(await listMemories(getAppDb())).toMatchObject([{ title: 'Poon Hill' }]);
    await press('tab', 'Memories');
    expect(screen.getByRole('header', { name: todayLocal().slice(0, 4) })).toBeOnTheScreen();
    await press('button', /^Poon Hill, .*Myagdi$/);
    expect(screen.getByRole('header', { name: 'Poon Hill' })).toBeOnTheScreen();
  });

  it('saves a bookmark in a new collection and opens it', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await press('button', 'Save a bookmark');
    await press('button', 'New collection');
    await type('Name', 'Recipes');
    await press('button', 'Add collection');
    await type('Web address', 'not an address');
    await press('button', 'Save bookmark');
    expect(screen.getByText('Enter a web address, like example.com.')).toBeOnTheScreen();
    await type('Web address', 'www.example.com/momo');
    await press('radio', 'Recipes');
    await press('button', 'Save bookmark');
    expect(await listBookmarks(getAppDb())).toMatchObject([
      { url: 'https://www.example.com/momo', collection_name: 'Recipes' },
    ]);
    await press('tab', 'Bookmarks');
    await press('button', /^example.com/);
    await press('button', 'Open in the browser');
    expect(openURL).toHaveBeenCalledWith('https://www.example.com/momo');
    openURL.mockRestore();
  });
});
