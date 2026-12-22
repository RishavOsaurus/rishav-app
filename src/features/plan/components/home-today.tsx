import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { groupToday } from '../domain/grouping';
import { useOpenTasks } from '../hooks/use-plan';
import { useToggleTask } from '../hooks/use-toggle-task';
import { TaskRow } from './task-row';

const SHOWN = 5;

/** Home's "today" block: overdue first, then today's tasks, up to five. */
export function HomeToday() {
  const { colors } = useTheme();
  const { data: open = [], isPending } = useOpenTasks();
  const toggle = useToggleTask();
  const currentDay = useToday();
  if (isPending) return null;

  const { overdue, today } = groupToday(open, currentDay);
  const due = [...overdue, ...today];
  const overdueIds = new Set(overdue.map((t) => t.id));

  if (due.length === 0) {
    return (
      <Card padded={false}>
        <EmptyState
          icon={<Icon name="plan" color={colors.ink} size={26} />}
          title="Nothing due today"
          description="Tasks due today and anything overdue will gather here."
        >
          <Button title="Add a task" variant="secondary" onPress={() => router.push('/task/new')} />
        </EmptyState>
      </Card>
    );
  }

  return (
    <View className="gap-sm">
      <ThemedText variant="headline" accessibilityRole="header">
        {due.length === 1 ? '1 task today' : `${due.length} tasks today`}
        {overdue.length > 0 ? (
          <ThemedText variant="headline" tone="danger">{`  ${overdue.length} overdue`}</ThemedText>
        ) : null}
      </ThemedText>
      {due.slice(0, SHOWN).map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          onToggle={toggle}
          overdue={overdueIds.has(task.id)}
          showDate={overdueIds.has(task.id)}
        />
      ))}
      <Button
        title={due.length > SHOWN ? `See all ${due.length} in Plan` : 'Open Plan'}
        variant="ghost"
        onPress={() => router.navigate('/plan')}
      />
    </View>
  );
}
