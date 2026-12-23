import { renderRouter, screen } from 'expo-router/testing-library';

import { runningApp } from '../running-app';

// Jest looks like Expo Go to Expo; most of these tests are about the installed app.
jest.mock('../running-app', () => ({ runningApp: jest.fn() }));
const installed = { version: '1.0.0', build: '1', inExpoGo: false, updatedAt: null };

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(runningApp).mockReturnValue(installed);
});

describe('About in Profile', () => {
  it('shows the version, and that no update has arrived', async () => {
    await renderRouter('./src/app', { initialUrl: '/profile' });
    expect(await screen.findByText('Version 1.0.0 (1)')).toBeOnTheScreen();
    expect(screen.getByText('As installed, no updates since.')).toBeOnTheScreen();
  });

  it('says when it is only running in Expo Go', async () => {
    jest.mocked(runningApp).mockReturnValue({ ...installed, inExpoGo: true });
    await renderRouter('./src/app', { initialUrl: '/profile' });
    expect(await screen.findByText('Running in Expo Go, for testing.')).toBeOnTheScreen();
  });
});
