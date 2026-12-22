import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { adToBs, bsToAd } from '@/lib/calendar/bs';
import { bsMonthName } from '@/lib/calendar/format';
import { spokenDate } from '@/lib/calendar/month';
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

describe('a Nepali birthday with its year', () => {
  it('takes a typed BS year without a Done key, then the day, and saves both', async () => {
    useCalendarStore.setState({ calendar: 'bs' });
    const month = adToBs(todayLocal())!.month;
    const name = bsMonthName(month);

    await renderRouter('./src/app', { initialUrl: '/person/new' });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Hari');
    await fireEvent.press(screen.getByRole('button', { name: 'Add birthday' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Date: 1 / }));

    // The year is right there, even while "Year unknown" is on.
    await fireEvent.changeText(screen.getByLabelText(/^Year, /), '2055');
    expect(screen.getByLabelText('Date: year unknown')).toHaveProp('value', false);
    await fireEvent.press(
      screen.getByRole('button', {
        name: new RegExp(`^${spokenDate(bsToAd({ year: 2055, month, day: 10 })!, 'bs')}`),
      }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Add person' }));
    await act(async () => {});

    expect(
      screen.getByRole('button', { name: new RegExp(`^Birthday, ${name} 10, 2055 · Turns `) }),
    ).toBeOnTheScreen();
    expect(await getAppDb().get('SELECT calendar, month, day, year FROM important_dates')).toEqual({
      calendar: 'bs',
      month,
      day: 10,
      year: 2055,
    });
  });
});
