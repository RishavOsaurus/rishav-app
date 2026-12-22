import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import AlarmScheduler from 'react-native-alarm-scheduler';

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

const scheduler = jest.mocked(AlarmScheduler);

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

  it('hides the alarm test in Expo Go, where alarms cannot ring', async () => {
    jest.mocked(runningApp).mockReturnValue({ ...installed, inExpoGo: true });
    await renderRouter('./src/app', { initialUrl: '/profile' });
    expect(await screen.findByText('Running in Expo Go, for testing.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Test alarm in 2 minutes' })).toBeNull();
  });

  it('sets one test alarm about two minutes ahead', async () => {
    await renderRouter('./src/app', { initialUrl: '/profile' });
    const before = Date.now();
    await fireEvent.press(await screen.findByRole('button', { name: 'Test alarm in 2 minutes' }));
    expect(await screen.findByText(/^Alarm set for /)).toBeOnTheScreen();
    expect(scheduler.scheduleAlarmAsync).toHaveBeenCalledTimes(1);
    const { timestamp } = scheduler.scheduleAlarmAsync.mock.calls[0][0];
    expect(timestamp! - before).toBeGreaterThanOrEqual(120_000);
    expect(timestamp! - before).toBeLessThan(150_000);
  });

  it('gives the alarm a UUID, the only kind of id the iPhone accepts', async () => {
    await renderRouter('./src/app', { initialUrl: '/profile' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Test alarm in 2 minutes' }));
    expect(await screen.findByText(/^Alarm set for /)).toBeOnTheScreen();
    expect(scheduler.scheduleAlarmAsync.mock.calls[0][0].id).toMatch(
      /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i,
    );
  });

  it('says so when the phone refuses alarms', async () => {
    scheduler.requestPermissionsAsync.mockResolvedValueOnce({
      platform: 'ios',
      status: 'denied',
      canScheduleExactAlarms: false,
      canOpenSettings: true,
    });
    await renderRouter('./src/app', { initialUrl: '/profile' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Test alarm in 2 minutes' }));
    expect(await screen.findByText("The phone didn't allow alarms (denied).")).toBeOnTheScreen();
    expect(scheduler.scheduleAlarmAsync).not.toHaveBeenCalled();
  });
});
