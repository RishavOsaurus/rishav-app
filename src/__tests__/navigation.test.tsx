import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

// Fonts load instantly in tests; the real app waits on the splash screen.
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

const renderApp = () => renderRouter('./src/app', { initialUrl: '/' });

describe('app navigation', () => {
  it('opens on Home with a greeting and a Profile button', async () => {
    await renderApp();
    expect(screen.getByText(/Good (morning|afternoon|evening)\./)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Profile' })).toBeOnTheScreen();
  });

  it('shows five tabs, with Home selected', async () => {
    await renderApp();
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    expect(screen.getByRole('tab', { name: /^Home, tab, 1 of 5/ })).toBeSelected();
    for (const name of ['Plan', 'Money', 'Documents', 'Vault']) {
      expect(screen.getByRole('tab', { name: new RegExp(`^${name}, tab`) })).not.toBeSelected();
    }
  });

  it.each([
    ['Plan', 'Nothing planned yet'],
    ['Money', 'No money tracked yet'],
    ['Documents', 'No documents yet'],
    ['Vault', 'The vault is empty'],
  ])('the %s tab shows its honest empty state', async (tab, heading) => {
    await renderApp();
    await fireEvent.press(screen.getByRole('tab', { name: new RegExp(`^${tab}, tab`) }));
    expect(screen.getByRole('header', { name: heading })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: new RegExp(`^${tab}, tab`) })).toBeSelected();
  });

  it('opens Profile from Home, with the theme choice', async () => {
    await renderApp();
    await fireEvent.press(screen.getByRole('button', { name: 'Profile' }));
    expect(screen).toHavePathname('/profile');
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dark' })).not.toBeChecked();
  });
});
