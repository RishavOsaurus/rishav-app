import { router, Stack, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon, type IconName } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useCalendar } from '@/lib/calendar/preference';
import { toLocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { PriorityDot } from '../components/priority-dot';
import { timeOf } from '../components/reminder-editor';
import { SubtaskList } from '../components/subtask-list';
import { Section } from '../components/task-form';
import { setTaskDone } from '../data/tasks-repo';
import { relativeDayLabel } from '../domain/grouping';
import { describeRecurrence, parseRecurrence } from '../domain/recurrence';
import { PRIORITY_LABELS } from '../domain/types';
import { usePlanWrite, useProject, useReminders, useTask } from '../hooks/use-plan';

/**
 * One task, to read and act on: tick it off, tick its steps. Editing is one
 * tap away on the pen button. Opened from lists and from notifications.
 */
export function TaskViewScreen() {
  const cal = useCalendar();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: task, isPending } = useTask(id);
  const { data: reminders = [] } = useReminders(id);
  const { data: project } = useProject(task?.project_id ?? '');
  const done = usePlanWrite((db, value: boolean) => setTaskDone(db, id, value));
  const currentDay = useToday();

  if (isPending) return <Screen>{null}</Screen>;
  if (!task) {
    return (
      <Screen>
        <Card padded={false}>
          <EmptyState title="This task is gone" description="It may have been deleted." />
        </Card>
      </Screen>
    );
  }

  const today = currentDay;
  const isDone = task.completed_at !== null;
  const rule = parseRecurrence(task.recurrence);
  const overdue = !isDone && task.due_date !== null && task.due_date < today;
  const nowMs = new Date().getTime();
  const upcoming = reminders.filter((r) => Date.parse(r.fire_at) > nowMs);

  const toggleDone = async () => {
    await done.mutateAsync(!isDone);
    if (!isDone) {
      if (router.canGoBack()) router.back();
      else router.replace('/plan');
    }
  };

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label="Edit task"
              onPress={() => router.push({ pathname: '/task/[id]/edit', params: { id } })}
            />
          ),
        }}
      />

      <View className="gap-sm">
        {isDone ? (
          <ThemedText variant="footnote" weight="semibold" tone="accent">
            DONE
          </ThemedText>
        ) : null}
        <ThemedText
          variant="title"
          accessibilityRole="header"
          tone={isDone ? 'muted' : 'default'}
          className={isDone ? 'line-through' : undefined}
        >
          {task.title}
        </ThemedText>
      </View>

      <Card className="gap-md">
        <Detail icon="calendar" label="Due" tone={overdue ? 'danger' : 'default'}>
          {task.due_date
            ? `${relativeDayLabel(task.due_date, today, cal)}${task.due_time ? ` at ${task.due_time}` : ''}${overdue ? ' (overdue)' : ''}`
            : 'Anytime'}
        </Detail>
        {rule ? (
          <Detail icon="repeat" label="Repeats">
            {describeRecurrence(rule)}
          </Detail>
        ) : null}
        {task.priority > 0 ? (
          <Detail icon="flag" label="Priority" extra={<PriorityDot priority={task.priority} />}>
            {PRIORITY_LABELS[task.priority]}
          </Detail>
        ) : null}
        {project ? (
          <Pressable
            onPress={() => router.push({ pathname: '/project/[id]', params: { id: project.id } })}
            accessibilityRole="link"
            accessibilityLabel={`Project: ${project.name}`}
          >
            <Detail icon="folder" label="Project">
              {project.name}
            </Detail>
          </Pressable>
        ) : null}
        <Detail icon="bell" label="Reminders">
          {upcoming.length === 0
            ? 'None'
            : upcoming
                .map((r) => {
                  const at = new Date(r.fire_at);
                  return `${relativeDayLabel(toLocalDate(at), today, cal)} at ${timeOf(at)}${r.alert_style === 'alarm' ? ' (alarm)' : ''}`;
                })
                .join('\n')}
        </Detail>
      </Card>

      {task.description ? (
        <Section title="Notes">
          <ThemedText>{task.description}</ThemedText>
        </Section>
      ) : null}

      <Section title="Steps">
        <SubtaskList taskId={task.id} />
      </Section>

      <Button
        title={isDone ? 'Mark not done' : 'Mark done'}
        variant={isDone ? 'outline' : 'primary'}
        size="lg"
        onPress={toggleDone}
      />
    </Screen>
  );
}

function Detail({
  icon,
  label,
  children,
  tone = 'default',
  extra,
}: {
  icon: IconName;
  label: string;
  children: ReactNode;
  tone?: 'default' | 'danger';
  extra?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View
      className="min-h-[32px] flex-row items-start gap-md"
      accessible
      accessibilityLabel={`${label}: ${String(children)}`}
    >
      <Icon name={icon} size={18} color={colors['ink-muted']} />
      <ThemedText variant="subhead" tone="muted" className="w-[84px]">
        {label}
      </ThemedText>
      <View className="flex-1 flex-row items-center gap-sm">
        <ThemedText tone={tone} weight="medium" className="flex-1">
          {children}
        </ThemedText>
        {extra}
      </View>
    </View>
  );
}
