import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Alert } from 'react-native';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

async function openHabits() {
  await renderRouter('./src/app', { initialUrl: '/plan' });
  await fireEvent.press(screen.getByRole('tab', { name: 'Habits' }));
}

async function addHabit(name: string, count?: { number: string; unit: string }) {
  await fireEvent.press(screen.getByRole('button', { name: 'New habit' }));
  expect(screen).toHavePathname('/habit/new');
  await fireEvent.changeText(screen.getByLabelText('Name'), name);
  if (count) {
    await fireEvent.press(screen.getByRole('radio', { name: 'Reach a number' }));
    await fireEvent.changeText(screen.getByLabelText('Number'), count.number);
    await fireEvent.changeText(screen.getByLabelText('Of what (optional)'), count.unit);
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Add habit' }));
  expect(screen).toHavePathname('/plan');
}

describe('Habit screens', () => {
  it('starts empty, adds a habit and ticks it off for today', async () => {
    await openHabits();
    expect(screen.getByRole('header', { name: 'No habits yet' })).toBeOnTheScreen();
    await addHabit('Read');
    const tick = screen.getByRole('checkbox', { name: 'Mark Read done today' });
    expect(tick).not.toBeChecked();
    await fireEvent.press(tick);
    expect(screen.getByRole('checkbox', { name: 'Mark Read not done today' })).toBeChecked();
    expect(screen.getByRole('header', { name: /^Today\s+1 of 1 done/ })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /^Read, done today, 1-day streak/ }),
    ).toBeOnTheScreen();
  });

  it('refuses a habit without a name', async () => {
    await openHabits();
    await fireEvent.press(screen.getByRole('button', { name: 'New habit' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add habit' }));
    expect(screen.getByText('Give it a name.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/habit/new');
  });

  it('counts up to a number with + and −, never below 0', async () => {
    await openHabits();
    await addHabit('Water', { number: '3', unit: 'glasses' });
    expect(screen.getByRole('button', { name: 'One less Water' })).toBeDisabled();
    for (let i = 0; i < 3; i++) {
      await fireEvent.press(screen.getByRole('button', { name: 'One more Water' }));
    }
    expect(screen.getByLabelText('3 of 3 glasses')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /^Water, done today, 3 of 3 glasses/ }),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'One less Water' }));
    expect(screen.getByLabelText('2 of 3 glasses')).toBeOnTheScreen();
  });

  it('opens a habit: back-fills yesterday, shows streaks and the grid, pauses, edits and deletes', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await openHabits();
    await addHabit('Walk');
    await fireEvent.press(screen.getByRole('button', { name: /^Walk/ }));
    expect(screen.getByRole('header', { name: 'Walk' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Current streak: No streak yet')).toBeOnTheScreen();
    expect(screen.getByLabelText(/: not done$/)).toBeOnTheScreen(); // today's cell in the grid

    // The habit is new, so yesterday counts once ticked; today then keeps the streak going.
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Today' }));
    expect(screen.getByRole('checkbox', { name: 'Today' })).toBeChecked();
    expect(screen.getByLabelText('Current streak: 1-day streak')).toBeOnTheScreen();
    expect(screen.getByLabelText('This month: 100%')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Pause habit' }));
    expect(screen.getByRole('button', { name: 'Resume habit' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit habit' }));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Evening walk');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByRole('header', { name: 'Evening walk' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit habit' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete habit' }));
    expect(screen).toHavePathname('/plan');
    expect(screen.getByRole('header', { name: 'No habits yet' })).toBeOnTheScreen();
    alert.mockRestore();
  });

  it('puts paused habits in their own group, and shows due habits on Home', async () => {
    await openHabits();
    await addHabit('Stretch');
    await addHabit('Journal');
    await fireEvent.press(screen.getByRole('button', { name: /^Journal/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pause habit' }));
    await act(async () => router.back());
    expect(screen.getByRole('header', { name: 'Paused' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: /^Home, tab/ }));
    expect(screen.getByRole('header', { name: /^Habits\s+0 of 1 done/ })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark Stretch done today' }));
    expect(screen.getByRole('header', { name: /^Habits\s+1 of 1 done/ })).toBeOnTheScreen();
  });
});
