import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getAppDb } from '@/lib/db/app-db';
import { notifyLocalChange, onLocalChange } from '@/lib/local-changes';
import { intentFor, setUpReminderNotifications, SNOOZE_MINUTES } from '@/lib/notifications/actions';
import { syncReminders } from '@/lib/notifications/scheduler';
import { todayLocal } from '@/lib/time';
import { setCount } from '@/features/growth/data/habit-logs-repo';
import { listHabitReminders } from '@/features/growth/data/habit-reminders';
import { getHabit } from '@/features/growth/data/habits-repo';
import { habitHref } from '@/features/growth/routes';
import { listPersonReminders } from '@/features/people/data/person-reminders';
import { personHref } from '@/features/people/routes';

import { listFutureReminders, moveReminder } from './data/reminders-repo';
import { setTaskDone } from './data/tasks-repo';
import { PLAN_KEY } from './hooks/use-plan';

const sync = () =>
  syncReminders(getAppDb(), async (db, now) => [
    ...(await listFutureReminders(db, now)),
    ...(await listHabitReminders(db, now)),
    ...(await listPersonReminders(db, now)),
  ]);

/**
 * Keeps the phone's reminder notifications in step with the tasks, and acts
 * on Snooze, Mark done and taps. Renders nothing; mounted once when signed in.
 */
export function RemindersRuntime() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;
    const run = (task: Promise<unknown>) =>
      task.catch((error) => {
        if (__DEV__) console.warn('[reminders]', error);
      });

    const act = async (response: Notifications.NotificationResponse | null) => {
      const intent = response ? intentFor(response) : null;
      if (!intent || !active) return;
      // Otherwise the phone hands the same response back on the next launch.
      await Notifications.clearLastNotificationResponseAsync();
      if (intent.kind === 'open') {
        router.push({ pathname: '/task/[id]', params: { id: intent.taskId } });
        return;
      }
      if (intent.kind === 'open-person') {
        router.push(personHref(intent.personId));
        return;
      }
      if (intent.kind === 'open-habit') {
        router.push(habitHref(intent.habitId));
        return;
      }
      if (intent.kind === 'habit-done') {
        const habit = await getHabit(getAppDb(), intent.habitId);
        if (habit) await setCount(getAppDb(), habit.id, intent.day, habit.target, todayLocal());
      } else if (intent.kind === 'snooze') {
        await moveReminder(
          getAppDb(),
          intent.reminderId,
          new Date(Date.now() + SNOOZE_MINUTES * 60_000),
        );
      } else {
        await setTaskDone(getAppDb(), intent.taskId, true);
      }
      notifyLocalChange();
      await queryClient.invalidateQueries({ queryKey: PLAN_KEY });
    };

    run(
      setUpReminderNotifications()
        .then(sync)
        // A response that arrived while the app was closed.
        .then(() => Notifications.getLastNotificationResponseAsync())
        .then((last) => act(last)),
    );

    const responses = Notifications.addNotificationResponseReceivedListener((r) => run(act(r)));
    const changes = onLocalChange(() => run(sync()));
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') run(sync());
    });

    return () => {
      active = false;
      responses.remove();
      changes();
      appState.remove();
    };
  }, [queryClient]);

  return null;
}
