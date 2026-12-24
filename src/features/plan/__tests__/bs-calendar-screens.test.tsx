import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { addBsMonths, adToBs, bsToAd } from '@/lib/calendar/bs';
import { formatDate } from '@/lib/calendar/format';
import { monthOf, monthTitle, spokenDate } from '@/lib/calendar/month';
import { useCalendarStore } from '@/lib/calendar/preference';
import { getAppDb } from '@/lib/db/app-db';
import { todayLocal } from '@/lib/time';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(() => null), setItemAsync: jest.fn(async () => {}) },
}));

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

afterEach(() => useCalendarStore.setState({ calendar: 'ad' }));

describe('the Nepali calendar on screen', () => {
  it('is chosen in Profile', async () => {
    await renderRouter('./src/app', { initialUrl: '/profile' });
    expect(screen.getByRole('radio', { name: 'English (AD)' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Nepali (BS)' }));
    expect(screen.getByRole('radio', { name: 'Nepali (BS)' })).toBeChecked();
    expect(useCalendarStore.getState().calendar).toBe('bs');
  });

  it('dates Home in BS', async () => {
    useCalendarStore.setState({ calendar: 'bs' });
    await renderRouter('./src/app', { initialUrl: '/' });
    expect(screen.getByText(formatDate(todayLocal(), 'bs', 'long'))).toBeOnTheScreen();
  });

  it('pages the Calendar tab through BS months, with both dates on each day', async () => {
    useCalendarStore.setState({ calendar: 'bs' });
    const today = todayLocal();
    await renderRouter('./src/app', { initialUrl: '/plan' });
    await fireEvent.press(screen.getByRole('tab', { name: 'Calendar' }));
    expect(
      screen.getByRole('header', { name: new RegExp(`^${monthTitle(monthOf(today, 'bs'))}, `) }),
    ).toBeOnTheScreen();
    expect(
      // A holiday today adds its name after this.
      screen.getByRole('button', { name: new RegExp(`^${spokenDate(today, 'bs')}, today`) }),
    ).toBeOnTheScreen();
  });

  it('picks a due date on the BS grid and saves the right day', async () => {
    useCalendarStore.setState({ calendar: 'bs' });
    const now = adToBs(todayLocal())!;
    const target = bsToAd(addBsMonths({ ...now, day: 1 }, 1)!)!;

    await renderRouter('./src/app', { initialUrl: '/plan' });
    await fireEvent.press(screen.getByRole('button', { name: 'New task' }));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Pay rent');
    await fireEvent.press(screen.getByRole('radio', { name: 'Pick a date' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Date: Today/ }));
    expect(screen.getByRole('radio', { name: 'Nepali (BS)' })).toBeChecked();
    await fireEvent.press(screen.getByRole('button', { name: 'Next month' }));
    await fireEvent.press(screen.getByRole('button', { name: spokenDate(target, 'bs') }));
    expect(
      screen.getByRole('button', { name: new RegExp(formatDate(target, 'bs', 'dayMonthYear')) }),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Add task' }));

    const row = await getAppDb().get<{ due_date: string }>(
      "SELECT due_date FROM tasks WHERE title = 'Pay rent'",
    );
    expect(row?.due_date).toBe(target);
  });
});
