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

const YEAR = new Date().getFullYear();

async function openGoals() {
  await renderRouter('./src/app', { initialUrl: '/plan' });
  await fireEvent.press(screen.getByRole('tab', { name: 'Goals' }));
}

async function addGoal(title: string, number?: { n: string; unit: string }) {
  await fireEvent.press(screen.getByRole('button', { name: 'New goal' }));
  await fireEvent.changeText(screen.getByLabelText('Goal'), title);
  if (number) {
    await fireEvent.changeText(screen.getByLabelText('Number'), number.n);
    await fireEvent.changeText(screen.getByLabelText('Of what'), number.unit);
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Add goal' }));
}

describe('Goal screens', () => {
  it('starts empty, with this year’s resolutions above', async () => {
    await openGoals();
    expect(screen.getByRole('header', { name: `Resolutions ${YEAR}` })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'No goals yet' })).toBeOnTheScreen();
  });

  it('refuses a goal without a title', async () => {
    await openGoals();
    await fireEvent.press(screen.getByRole('button', { name: 'New goal' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add goal' }));
    expect(screen.getByText('Give it a title.')).toBeOnTheScreen();
  });

  it('tracks a goal by number and steps, then achieves it into history', async () => {
    await openGoals();
    await addGoal('Read', { n: '4', unit: 'books' });
    expect(screen.getByRole('header', { name: 'Read' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'One more Read' }));
    expect(screen.getAllByText('1 of 4 books').length).toBeGreaterThan(0);

    await fireEvent.changeText(screen.getByLabelText('Add a step'), 'Join the library');
    await fireEvent(screen.getByLabelText('Add a step'), 'submitEditing');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Join the library' }));
    // (1/4 + 1/1) / 2 = 62.5% → 63%
    expect(screen.getByLabelText(/^63 percent: 1 of 4 books · 1 of 1 step$/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Mark achieved' }));
    expect(screen.getByText('ACHIEVED')).toBeOnTheScreen();
    await act(async () => router.back());
    expect(screen.getByRole('header', { name: 'No goals yet' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Finished goals' }));
    expect(screen.getByRole('button', { name: /^Read, Achieved/ })).toBeOnTheScreen();
  });

  it('groups goals by timeframe, shows this month’s on Home, edits and deletes', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.style === 'destructive')?.onPress?.();
    });
    await openGoals();
    await addGoal('Run 50 km');
    await act(async () => router.back());
    expect(screen.getByRole('header', { name: /^This month\s+1/ })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: /^Home, tab/ }));
    expect(screen.getByRole('button', { name: /^Run 50 km/ })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /^Run 50 km/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit goal' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Long term' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByText('LONG TERM')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit goal' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete goal' }));
    expect(screen.getByText('No goals for this month yet.')).toBeOnTheScreen();
    alert.mockRestore();
  });

  it('writes a resolution linked to a goal, marks it kept, and shows it in the year review', async () => {
    await openGoals();
    await addGoal('Read', { n: '2', unit: 'books' });
    await fireEvent.press(screen.getByRole('button', { name: 'One more Read' }));
    await act(async () => router.back());

    await fireEvent.press(screen.getByRole('button', { name: `Write a resolution for ${YEAR}` }));
    await fireEvent.changeText(screen.getByLabelText('Resolution'), 'Read more');
    await fireEvent.press(screen.getByRole('radio', { name: 'Read' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add resolution' }));
    expect(screen.getByRole('button', { name: 'Read more, In progress, 50%' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: /^Read more/ }));
    expect(screen.getByRole('header', { name: 'Read more' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Kept' }));
    await act(async () => router.back());
    expect(screen.getByRole('button', { name: /^Read more, Kept/ })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Year in review' }));
    expect(screen.getByRole('header', { name: String(YEAR) })).toBeOnTheScreen();
    expect(screen.getByLabelText('Resolutions kept: 1 of 1')).toBeOnTheScreen();
    expect(screen.getByLabelText('Read more: Kept')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Next year' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Previous year' }));
    expect(screen.getByText(`No resolutions for ${YEAR - 1}.`)).toBeOnTheScreen();
  });
});
