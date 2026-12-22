import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useCalendar } from '@/lib/calendar/preference';
import { todayLocal } from '@/lib/time';
import { useTheme } from '@/theme';

import { relativeDayLabel } from '../domain/grouping';
import { describeRecurrence, parseRecurrence } from '../domain/recurrence';
import { PRIORITY_LABELS, type TaskListItem } from '../domain/types';
import { PriorityDot } from './priority-dot';

type TaskRowProps = {
  task: TaskListItem;
  onToggle: (task: TaskListItem) => void;
  /** Show the due day in the details line (Upcoming already groups by day). */
  showDate?: boolean;
  overdue?: boolean;
};

/** One task: a round tick on the left, title and details, tap to open. */
export function TaskRow({ task, onToggle, showDate = true, overdue = false }: TaskRowProps) {
  const cal = useCalendar();
  const { colors } = useTheme();
  const done = task.completed_at !== null;
  const rule = parseRecurrence(task.recurrence);

  const details = [
    showDate && task.due_date ? relativeDayLabel(task.due_date, todayLocal(), cal) : null,
    task.due_time,
    task.project_name,
    task.subtasks_total > 0 ? `${task.subtasks_done}/${task.subtasks_total}` : null,
  ].filter(Boolean);

  const spoken = [
    task.title,
    done ? 'done' : null,
    overdue ? 'overdue' : null,
    ...details.filter((d) => d !== `${task.subtasks_done}/${task.subtasks_total}`),
    task.subtasks_total > 0
      ? `${task.subtasks_done} of ${task.subtasks_total} subtasks done`
      : null,
    rule ? describeRecurrence(rule) : null,
    task.priority > 0 ? PRIORITY_LABELS[task.priority] : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View className="min-h-[64px] flex-row items-center rounded-lg border border-rim bg-surface pr-md">
      <Pressable
        onPress={() => onToggle(task)}
        accessibilityRole="checkbox"
        accessibilityLabel={done ? `Mark ${task.title} not done` : `Mark ${task.title} done`}
        accessibilityState={{ checked: done }}
        className="h-[56px] w-[56px] items-center justify-center"
      >
        <View
          className={`h-[26px] w-[26px] items-center justify-center rounded-full border-2 ${
            done ? 'border-accent bg-accent' : overdue ? 'border-danger' : 'border-border-strong'
          }`}
        >
          {done ? <Icon name="check" size={14} color={colors['on-accent']} /> : null}
        </View>
      </Pressable>

      <Pressable
        onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint="Opens the task"
        className="flex-1 gap-xs py-md"
      >
        <ThemedText
          weight="medium"
          tone={done ? 'muted' : 'default'}
          className={done ? 'line-through' : undefined}
          numberOfLines={2}
        >
          {task.title}
        </ThemedText>
        {details.length > 0 || rule ? (
          <View className="flex-row flex-wrap items-center gap-xs">
            {rule ? <Icon name="repeat" size={13} color={colors['ink-muted']} /> : null}
            <ThemedText variant="footnote" tone={overdue ? 'danger' : 'muted'}>
              {details.join(' · ')}
            </ThemedText>
          </View>
        ) : null}
      </Pressable>
      <PriorityDot priority={task.priority} />
    </View>
  );
}
