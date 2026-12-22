import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

import type { TaskListItem } from '../domain/types';
import { TaskRow } from './task-row';

type TaskSectionProps = {
  title: string;
  tasks: readonly TaskListItem[];
  onToggle: (task: TaskListItem) => void;
  tone?: 'default' | 'danger';
  showDate?: boolean;
  overdue?: boolean;
};

/** A titled group of task rows ("Overdue", "Today", "Tomorrow", …). */
export function TaskSection({
  title,
  tasks,
  onToggle,
  tone = 'default',
  showDate = false,
  overdue = false,
}: TaskSectionProps) {
  if (tasks.length === 0) return null;
  return (
    <View className="gap-sm">
      <ThemedText variant="headline" tone={tone} accessibilityRole="header">
        {title}
        <ThemedText variant="headline" tone="faint">
          {`  ${tasks.length}`}
        </ThemedText>
      </ThemedText>
      <View className="gap-sm">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            onToggle={onToggle}
            showDate={showDate}
            overdue={overdue}
          />
        ))}
      </View>
    </View>
  );
}
