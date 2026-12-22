import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { AppState, type AppStateStatus, Text } from 'react-native';

import { ThemeProvider } from '@/theme';

import { AppLock } from '../app-lock';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

const auth = jest.mocked(LocalAuthentication);
let changeAppState: (state: AppStateStatus) => void = () => {};
let now = Date.UTC(2026, 11, 16, 9, 0, 0);

beforeEach(() => {
  auth.getEnrolledLevelAsync.mockResolvedValue(LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG);
  auth.authenticateAsync.mockReset().mockResolvedValue({ success: true });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    changeAppState = listener as (state: AppStateStatus) => void;
    return { remove: jest.fn() } as never;
  });
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});
afterEach(() => jest.restoreAllMocks());

const secret = () => screen.queryByText('Private balance', { includeHiddenElements: false });
const isLocked = () => screen.queryByTestId('app-lock') !== null;

async function renderLock(enabled = true) {
  const result = await render(
    <AppLock enabled={enabled}>
      <Text>Private balance</Text>
    </AppLock>,
    { wrapper: ThemeProvider },
  );
  await act(async () => {});
  return result;
}

async function leaveFor(ms: number) {
  await act(async () => changeAppState('inactive'));
  await act(async () => changeAppState('background'));
  now += ms;
  await act(async () => changeAppState('active'));
}

describe('AppLock', () => {
  it('asks to unlock on launch and shows the app once unlocked', async () => {
    let finish: (r: { success: true }) => void = () => {};
    auth.authenticateAsync.mockImplementationOnce(
      () => new Promise((resolve) => (finish = resolve)),
    );
    await renderLock();
    expect(isLocked()).toBe(true);
    expect(secret()).toBeNull(); // hidden from screen readers too

    await act(async () => finish({ success: true }));
    expect(isLocked()).toBe(false);
    expect(secret()).toBeOnTheScreen();
  });

  it('does nothing while signed out', async () => {
    await renderLock(false);
    expect(auth.authenticateAsync).not.toHaveBeenCalled();
    expect(isLocked()).toBe(false);
  });

  it('stays locked after a cancel, without asking again by itself', async () => {
    auth.authenticateAsync.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    await renderLock();
    expect(isLocked()).toBe(true);
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);

    // The prompt itself makes iOS report inactive → active; that must not re-prompt.
    await act(async () => changeAppState('inactive'));
    await act(async () => changeAppState('active'));
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Unlock' }));
    await act(async () => {});
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(2);
    expect(isLocked()).toBe(false);
  });

  it('explains a failed attempt', async () => {
    auth.authenticateAsync.mockResolvedValueOnce({ success: false, error: 'lockout' });
    await renderLock();
    expect(screen.getByRole('alert')).toHaveTextContent(/Too many tries/);
  });

  it('covers the app in the app switcher without asking to unlock', async () => {
    await renderLock();
    await act(async () => changeAppState('inactive'));
    expect(isLocked()).toBe(true);
    expect(screen.queryByRole('button', { name: 'Unlock' })).toBeNull();
    await act(async () => changeAppState('active'));
    expect(isLocked()).toBe(false);
  });

  it('does not lock after a short trip away', async () => {
    await renderLock();
    await leaveFor(30_000);
    expect(isLocked()).toBe(false);
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);
  });

  it('locks again after more than a minute away', async () => {
    await renderLock();
    auth.authenticateAsync.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    await leaveFor(61_000);
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(2);
    expect(isLocked()).toBe(true);
    expect(secret()).toBeNull();
  });

  it('explains when the phone has no lock, then lets the owner in and stops asking', async () => {
    auth.getEnrolledLevelAsync.mockResolvedValue(LocalAuthentication.SecurityLevel.NONE);
    await renderLock();
    expect(screen.getByText('App lock is off')).toBeOnTheScreen();
    expect(auth.authenticateAsync).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(secret()).toBeOnTheScreen();

    await leaveFor(5 * 60_000);
    expect(isLocked()).toBe(false);
  });

  it('drops the lock on sign-out', async () => {
    auth.authenticateAsync.mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    const { rerender } = await renderLock();
    expect(isLocked()).toBe(true);
    await rerender(
      <AppLock enabled={false}>
        <Text>Private balance</Text>
      </AppLock>,
    );
    expect(isLocked()).toBe(false);
  });
});
