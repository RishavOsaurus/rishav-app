import type { NotificationResponse } from 'expo-notifications';

import { newId } from '@/lib/ids';

import { intentFor, readLinkPage } from '../actions';

const response = (page: unknown) =>
  ({
    actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
    notification: {
      date: 0,
      request: { identifier: newId(), content: { data: { kind: 'link', page } } },
    },
  }) as unknown as NotificationResponse;

describe('reminders that open a page', () => {
  it('opens the bill, debt or document it is about', () => {
    const id = newId();
    for (const on of ['bill', 'debt', 'document'] as const) {
      expect(intentFor(response(`${on}/${id}`))).toEqual({ kind: 'open-link', page: { on, id } });
    }
  });

  it('ignores anything else', () => {
    for (const page of [`note/${newId()}`, 'bill/../profile', 'bill/', null, 7]) {
      expect(readLinkPage(page)).toBeNull();
      expect(intentFor(response(page))).toBeNull();
    }
  });
});
