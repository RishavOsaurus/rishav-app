import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

import { ReminderEditor, type ReminderItem } from '../components/reminder-editor';
import { TaskForm } from '../components/task-form';
import { deleteTask, saveTaskEdits, type ReminderDraft } from '../data/tasks-repo';
import { parseRecurrence } from '../domain/recurrence';
import type { TaskData } from '../domain/schema';
import type { ReminderRow, TaskRow } from '../domain/types';
import { useNotificationAccess } from '../hooks/use-notification-access';
import { usePlanWrite, useReminders, useTask } from '../hooks/use-plan';

/** Edit every field of a task and its reminders; nothing is saved until "Save changes". */
export function TaskEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: task, isPending } = useTask(id);
  const { data: reminders, isPending: remindersPending } = useReminders(id);

  if (isPending || remindersPending) return <Screen>{null}</Screen>;
  if (!task) {
    return (
      <Screen>
        <Card padded={false}>
          <EmptyState title="This task is gone" description="It may have been deleted." />
        </Card>
      </Screen>
    );
  }
  return <EditForm task={task} saved={reminders ?? []} />;
}

type Draft = ReminderItem & ReminderDraft;

function EditForm({ task, saved }: { task: TaskRow; saved: ReminderRow[] }) {
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    saved.map((r) => ({
      key: r.id,
      id: r.id,
      at: new Date(r.fire_at),
      touched: false,
      alert_style: r.alert_style,
    })),
  );
  const nextKey = useRef(0);
  const { access, requestIfNeeded } = useNotificationAccess();
  const save = usePlanWrite((db, data: TaskData) =>
    saveTaskEdits(
      db,
      task.id,
      data,
      drafts.map(({ id, at, touched, alert_style }) => ({ id, at, touched, alert_style })),
    ),
  );
  const remove = usePlanWrite((db) => deleteTask(db, task.id));

  const confirmDelete = () =>
    Alert.alert('Delete this task?', 'Its steps and reminders go with it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await remove.mutateAsync(undefined);
          // Close this form and the task's page: back to wherever it was opened from.
          router.dismiss(2);
        },
      },
    ]);

  return (
    <Screen>
      <TaskForm
        submitLabel="Save changes"
        defaults={{
          title: task.title,
          description: task.description,
          due_date: task.due_date,
          due_time: task.due_time,
          priority: task.priority,
          project_id: task.project_id,
          recurrence: parseRecurrence(task.recurrence),
        }}
        renderReminders={(due) => (
          <ReminderEditor
            due={due}
            items={drafts}
            access={access}
            onAdd={(at) => {
              if (drafts.length === 0 && access !== 'granted') void requestIfNeeded();
              setDrafts((list) => [
                ...list,
                {
                  key: `new-${nextKey.current++}`,
                  id: null,
                  at,
                  touched: true,
                  alert_style: 'notification',
                },
              ]);
            }}
            onChange={(key, at) =>
              setDrafts((list) =>
                list.map((d) => (d.key === key ? { ...d, at, touched: true } : d)),
              )
            }
            onStyle={(key, alert_style) =>
              setDrafts((list) => list.map((d) => (d.key === key ? { ...d, alert_style } : d)))
            }
            onRemove={(key) => setDrafts((list) => list.filter((d) => d.key !== key))}
          />
        )}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
      <Button title="Delete task" variant="destructive" onPress={confirmDelete} />
    </Screen>
  );
}
