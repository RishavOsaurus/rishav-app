import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { supabaseFake } from '../../../../jest/supabase-fake';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

beforeEach(() => supabaseFake.reset());

async function addTaskThenOpenProfile(title: string) {
  await renderRouter('./src/app', { initialUrl: '/plan' });
  await fireEvent.press(screen.getByRole('button', { name: 'New task' }));
  await fireEvent.changeText(screen.getByLabelText('Title'), title);
  await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));
  await fireEvent.press(screen.getByRole('tab', { name: /^Home, tab/ }));
  await fireEvent.press(screen.getByRole('button', { name: 'Profile' }));
}

describe('Backup in Profile', () => {
  it('"Back up now" copies tasks to the cloud', async () => {
    await addTaskThenOpenProfile('Renew passport');
    await fireEvent.press(screen.getByRole('button', { name: 'Back up now' }));
    expect(await screen.findByText(/^Everything is backed up/)).toBeOnTheScreen();
    expect(supabaseFake.rows('tasks')).toEqual([
      expect.objectContaining({ title: 'Renew passport' }),
    ]);
  });

  it('keeps changes and says why when the backup fails', async () => {
    supabaseFake.failTableCalls('Network request failed');
    await addTaskThenOpenProfile('Renew passport');
    await fireEvent.press(screen.getByRole('button', { name: 'Back up now' }));
    expect(
      await screen.findByText("1 change waiting. Couldn't reach the internet. Trying again soon."),
    ).toBeOnTheScreen();
    expect(supabaseFake.rows('tasks')).toEqual([]);
  });
});
