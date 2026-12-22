import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { OWNER_EMAIL, OWNER_PASSWORD, supabaseFake } from '../../jest/supabase-fake';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

const renderApp = (url = '/') => renderRouter('./src/app', { initialUrl: url });

async function signInWith(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('Email'), email);
  await fireEvent.changeText(screen.getByLabelText('Password'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
}

describe('signed out', () => {
  beforeEach(() => supabaseFake.reset(false));

  it('shows only the sign-in screen, with no sign-up anywhere', async () => {
    await renderApp();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeOnTheScreen();
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
    expect(screen.queryByText(/sign up|create account|register/i)).toBeNull();
  });

  it('cannot open a private screen by its address', async () => {
    await renderApp('/money');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeOnTheScreen();
    expect(screen.queryByText('No money tracked yet')).toBeNull();
  });

  it('checks the form before contacting Supabase', async () => {
    await renderApp();
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter a valid email address.')).toBeOnTheScreen();
    expect(screen.getByText('Enter your password.')).toBeOnTheScreen();
    expect(supabaseFake.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('explains a wrong password and stays on sign-in', async () => {
    await renderApp();
    await signInWith(OWNER_EMAIL, 'wrong password');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "That email and password don't match.",
    );
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
  });

  it('explains being offline', async () => {
    supabaseFake.failNextSignIn(new TypeError('Network request failed'));
    await renderApp();
    await signInWith(OWNER_EMAIL, OWNER_PASSWORD);
    expect(await screen.findByRole('alert')).toHaveTextContent(/No internet connection/);
  });

  it('opens Home after signing in with a messy-but-right email', async () => {
    await renderApp();
    await signInWith(`  ${OWNER_EMAIL.toUpperCase()} `, OWNER_PASSWORD);
    expect(await screen.findByText(/Good (morning|afternoon|evening)\./)).toBeOnTheScreen();
    expect(screen.getAllByRole('tab')).toHaveLength(5);
  });
});

describe('signed in', () => {
  beforeEach(() => supabaseFake.reset(true));

  it('opens straight to Home, never showing sign-in', async () => {
    await renderApp();
    expect(screen.getByText(/Good (morning|afternoon|evening)\./)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  it('shows the account on Profile and signs out after confirming', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    await renderApp('/profile');
    expect(screen.getByText(OWNER_EMAIL)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    expect(alert).toHaveBeenCalledWith('Sign out?', expect.any(String), expect.any(Array));
    expect(supabaseFake.auth.signOut).not.toHaveBeenCalled(); // nothing happens until confirmed

    const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => Promise<void> }[];
    await act(async () => {
      await buttons.find((b) => b.text === 'Sign out')?.onPress?.();
    });
    expect(supabaseFake.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeOnTheScreen();
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
  });
});
