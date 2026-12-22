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

const settle = () => act(async () => {});

describe('adding a Nepali birthday', () => {
  it('picks the day on the BS grid and shows it as a Nepali date', async () => {
    useCalendarStore.setState({ calendar: 'bs' });
    const now = adToBs(todayLocal())!;
    const target = bsToAd({ ...now, day: 10 })!;

    await renderRouter('./src/app', { initialUrl: '/person/new' });
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Asha');
    await fireEvent.press(screen.getByRole('button', { name: 'Add birthday' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Date: 1 / }));
    expect(screen.getByRole('radio', { name: 'Nepali (BS)' })).toBeChecked();
    await fireEvent.press(
      screen.getByRole('button', { name: new RegExp(`^${spokenDate(target, 'bs')}`) }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Add person' }));
    await settle();

    expect(screen.getByRole('header', { name: 'Asha' })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: new RegExp(`^Birthday, 10 ${bsMonthName(now.month)}`) }),
    ).toBeOnTheScreen();
    const row = await getAppDb().get<{ calendar: string; month: number; day: number }>(
      "SELECT calendar, month, day FROM important_dates WHERE kind = 'birthday'",
    );
    expect(row).toEqual({ calendar: 'bs', month: now.month, day: 10 });
  });
});
