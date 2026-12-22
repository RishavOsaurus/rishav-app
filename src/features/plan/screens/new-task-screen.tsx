import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';

import { Screen } from '@/components/screen';
import { isLocalDate } from '@/lib/time';

import { ReminderEditor, type ReminderItem } from '../components/reminder-editor';
import { TaskForm } from '../components/task-form';
import { createTask } from '../data/tasks-repo';
import type { TaskData } from '../domain/schema';
import { useNotificationAccess } from '../hooks/use-notification-access';
import { usePlanWrite } from '../hooks/use-plan';

/** "New task" sheet. Can be opened with a date (from the calendar) or a project. */
export function NewTaskScreen() {
  const params = useLocalSearchParams<{ date?: string; project?: string }>();
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const nextKey = useRef(0);
  const { access, requestIfNeeded } = useNotificationAccess();
  const create = usePlanWrite((db, a: { data: TaskData; at: Date[] }) =>
    createTask(db, a.data, new Date(), a.at),
  );

  const addReminder = (at: Date) => {
    // Ask the first time, while the person is thinking about reminders.
    if (reminders.length === 0 && access !== 'granted') void requestIfNeeded();
    setReminders((list) => [...list, { key: String(nextKey.current++), at }]);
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
            onRemove={(key) => setReminders((list) => list.filter((r) => r.key !== key))}
          />
        )}
        onSubmit={async (data) => {
          await create.mutateAsync({ data, at: reminders.map((r) => r.at) });
          router.back();
        }}
      />
    </Screen>
  );
}
