import * as Notifications from 'expo-notifications';

import {
  HABIT_CATEGORY,
  REMINDER_CATEGORY,
  type HabitReminderData,
  type LinkReminderData,
  type PersonReminderData,
  type ReminderData,
} from './scheduler';
import { SNOOZE_MINUTES } from './snooze';

/** The pages a 'link' reminder may open; anything else is ignored. */
export type LinkPage = { on: 'bill' | 'debt' | 'document'; id: string };
export function readLinkPage(page: unknown): LinkPage | null {
  const match = /^(bill|debt|document)\/([0-9a-f-]{36})$/.exec(
    typeof page === 'string' ? page : '',
  );
  return match ? { on: match[1] as LinkPage['on'], id: match[2] } : null;
}

export const SNOOZE_ACTION = 'snooze';
export const DONE_ACTION = 'done';

/**
 * One-time setup: show reminders even while the app is open, and register
 * the Snooze / Mark done buttons. They don't open the app.
 */
export async function setUpReminderNotifications(): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY, [
    {
      identifier: SNOOZE_ACTION,
      buttonTitle: `Snooze ${SNOOZE_MINUTES} min`,
      options: { opensAppToForeground: false },
    },
    { identifier: DONE_ACTION, buttonTitle: 'Mark done', options: { opensAppToForeground: false } },
  ]);
  await Notifications.setNotificationCategoryAsync(HABIT_CATEGORY, [
    { identifier: DONE_ACTION, buttonTitle: 'Mark done', options: { opensAppToForeground: false } },
  ]);
}

export type ReminderIntent =
  | { kind: 'open'; taskId: string }
  | { kind: 'snooze'; reminderId: string }
  | { kind: 'done'; taskId: string }
  | { kind: 'open-habit'; habitId: string }
  | { kind: 'habit-done'; habitId: string; day: string }
  | { kind: 'open-person'; personId: string }
  | { kind: 'open-link'; page: LinkPage };

const handled = new Set<string>();

/**
 * Turns a notification response into what the app should do. The same
 * response can arrive twice (live, then again as the "last response" on the
 * next launch), so each is acted on once.
 */
export function intentFor(response: Notifications.NotificationResponse): ReminderIntent | null {
  const { identifier, content } = response.notification.request;
  const key = `${identifier}|${response.notification.date}|${response.actionIdentifier}`;
  if (handled.has(key)) return null;
  const person = content.data as Partial<PersonReminderData> | undefined;
  if (person?.kind === 'person') {
    if (typeof person.personId !== 'string') return null;
    handled.add(key);
    return { kind: 'open-person', personId: person.personId };
  }
  const link = content.data as Partial<LinkReminderData> | undefined;
  if (link?.kind === 'link') {
    const page = readLinkPage(link.page);
    if (!page) return null;
    handled.add(key);
    return { kind: 'open-link', page };
  }
  const habit = content.data as Partial<HabitReminderData> | undefined;
  if (habit?.kind === 'habit') {
    if (typeof habit.habitId !== 'string' || typeof habit.day !== 'string') return null;
    handled.add(key);
    return response.actionIdentifier === DONE_ACTION
      ? { kind: 'habit-done', habitId: habit.habitId, day: habit.day }
      : { kind: 'open-habit', habitId: habit.habitId };
  }
  const data = content.data as Partial<ReminderData> | undefined;
  if (typeof data?.taskId !== 'string' || typeof data.reminderId !== 'string') return null;
  handled.add(key);

  if (response.actionIdentifier === SNOOZE_ACTION)
    return { kind: 'snooze', reminderId: data.reminderId };
  if (response.actionIdentifier === DONE_ACTION) return { kind: 'done', taskId: data.taskId };
  return { kind: 'open', taskId: data.taskId };
}

/** Test-only: forget which responses were handled. */
export function resetHandledResponses(): void {
  handled.clear();
}
