import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Screen } from '@/components/screen';
import { isLocalDate } from '@/lib/time';

import { ReminderEditor, type ReminderItem } from '../components/reminder-editor';
import { TaskForm } from '../components/task-form';
import { createTask, type NewReminder } from '../data/tasks-repo';
import type { TaskData } from '../domain/schema';
import { useNotificationAccess } from '../hooks/use-notification-access';
import { usePlanWrite } from '../hooks/use-plan';

function nextHour(now: Date): Date {
  const at = new Date(now);
  at.setHours(at.getHours() + 1, 0, 0, 0);
  return at;
}

/** "New task" sheet. Can be opened with a date (from the calendar) or a project. */
export function NewTaskScreen() {
  const params = useLocalSearchParams<{
    date?: string;
    project?: string;
    /** Set by Home's "Reminder": starts with a reminder at the next full hour. */
    remind?: string;
  }>();
  const [reminders, setReminders] = useState<ReminderItem[]>(() =>
    params.remind ? [{ key: 'first', at: nextHour(new Date()), alert_style: 'notification' }] : [],
  );
  const nextKey = useRef(0);
  const { access, requestIfNeeded } = useNotificationAccess();
  const create = usePlanWrite((db, a: { data: TaskData; reminders: NewReminder[] }) =>
    createTask(db, a.data, new Date(), a.reminders),
  );

  // Once, when it opens with a reminder already in it.
  const asked = useRef(false);
  useEffect(() => {
    if (!params.remind || asked.current || access === 'granted') return;
    asked.current = true;
    void requestIfNeeded();
  }, [params.remind, access, requestIfNeeded]);

  const addReminder = (at: Date) => {
    // Ask the first time, while the person is thinking about reminders.
    if (reminders.length === 0 && access !== 'granted') void requestIfNeeded();
    setReminders((list) => [
      ...list,
      { key: String(nextKey.current++), at, alert_style: 'notification' },
    ]);
  };

  return (
    <Screen>
      <TaskForm
        submitLabel="Add task"
        defaults={{
          title: '',
          due_date: params.date && isLocalDate(params.date) ? params.date : null,
          project_id: params.project ?? null,
        }}
        renderReminders={(due) => (
          <ReminderEditor
            due={due}
            items={reminders}
            access={access}
            onAdd={addReminder}
            onChange={(key, at) =>
              setReminders((list) => list.map((r) => (r.key === key ? { ...r, at } : r)))
            }
            onStyle={(key, alert_style) =>
              setReminders((list) => list.map((r) => (r.key === key ? { ...r, alert_style } : r)))
            }
            onRemove={(key) => setReminders((list) => list.filter((r) => r.key !== key))}
          />
        )}
        onSubmit={async (data) => {
          await create.mutateAsync({ data, reminders });
          router.back();
        }}
      />
    </Screen>
  );
}
