import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getAppDb } from '@/lib/db/app-db';
import { notifyLocalChange, onLocalChange } from '@/lib/local-changes';
import { handleAlarmAnswers, onAlarmAnswer } from '@/lib/alarms/answers';
import type { AlarmInfo } from '@/lib/alarms/plan';
import { syncAlarms } from '@/lib/alarms/sync';
import { intentFor, setUpReminderNotifications } from '@/lib/notifications/actions';
import { syncReminders } from '@/lib/notifications/scheduler';
import { SNOOZE_MINUTES } from '@/lib/notifications/snooze';
import { todayLocal } from '@/lib/time';
import { setCount } from '@/features/growth/data/habit-logs-repo';
import { isHabitAlarmLive } from '@/features/growth/data/habit-reminders';
import { getHabit } from '@/features/growth/data/habits-repo';
import { habitHref } from '@/features/growth/routes';
import { isPersonAlarmLive } from '@/features/people/data/person-reminders';
import { personHref } from '@/features/people/routes';
import { listAllReminders } from '@/features/links/all-reminders';
import { isLinkAlarmLive, linkHref } from '@/features/links/link-reminders';

import { isTaskAlarmLive, moveReminder } from './data/reminders-repo';
import { setTaskDone } from './data/tasks-repo';
import { PLAN_KEY } from './hooks/use-plan';

const isLive = ({ kind, reminderId, targetId, day }: AlarmInfo) =>
  kind === 'habit'
    ? isHabitAlarmLive(getAppDb(), targetId, day ?? '')
    : kind === 'person'
      ? isPersonAlarmLive(getAppDb(), reminderId)
      : kind === 'link'
        ? isLinkAlarmLive(getAppDb(), targetId, reminderId)
        : isTaskAlarmLive(getAppDb(), reminderId);

const syncPhone = () =>
  syncReminders(getAppDb(), listAllReminders, undefined, (_db, wanted, now) =>
    syncAlarms(wanted, isLive, now),
  );

/** Ticks the habit for that day. */
const finishHabit = async (habitId: string, day: string) => {
  const habit = await getHabit(getAppDb(), habitId);
  if (habit) await setCount(getAppDb(), habit.id, day, habit.target, todayLocal());
};

/** Done on a ringing alarm. A birthday, bill, debt or document has nothing to tick. */
async function finishAlarm({ kind, targetId, day }: AlarmInfo): Promise<void> {
  if (kind === 'task') await setTaskDone(getAppDb(), targetId, true);
  else if (kind === 'habit') await finishHabit(targetId, day ?? '');
}

/**
 * Keeps the phone's notifications and alarms in step with the tasks, habits
 * and dates, and acts on Snooze, Done and taps. Renders nothing; mounted once
 * when signed in.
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
      if (intent.kind === 'open-link') {
        router.push(linkHref(intent.page));
        return;
      }
      if (intent.kind === 'open-habit') {
        router.push(habitHref(intent.habitId));
        return;
      }
      if (intent.kind === 'habit-done') {
        await finishHabit(intent.habitId, intent.day);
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

    // Button presses on alarms come first: setting alarms would lose them.
    const sync = async () => {
      let answered = false;
      try {
        await handleAlarmAnswers(async (info) => {
          answered = true;
          await finishAlarm(info);
        });
      } catch (error) {
        if (__DEV__) console.warn('[alarms]', error);
      }
      if (answered) {
        notifyLocalChange();
        await queryClient.invalidateQueries({ queryKey: PLAN_KEY });
      }
      await syncPhone();
    };

    run(
      setUpReminderNotifications()
        .then(sync)
        // A response that arrived while the app was closed.
        .then(() => Notifications.getLastNotificationResponseAsync())
        .then((last) => act(last)),
    );

    const responses = Notifications.addNotificationResponseReceivedListener((r) => run(act(r)));
    const answers = onAlarmAnswer(() => run(sync()));
    const changes = onLocalChange(() => run(sync()));
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') run(sync());
    });

    return () => {
      active = false;
      responses.remove();
      answers();
      changes();
      appState.remove();
    };
  }, [queryClient]);

  return null;
}
