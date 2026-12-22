import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { TaskSection } from '../components/task-section';
import { groupToday } from '../domain/grouping';
import { useOpenTasks } from '../hooks/use-plan';
import { useToggleTask } from '../hooks/use-toggle-task';

export function TodayView() {
  const { colors } = useTheme();
  const { data: open = [], isPending } = useOpenTasks();
  const toggle = useToggleTask();
  const currentDay = useToday();
  if (isPending) return null;

  const { overdue, today } = groupToday(open, currentDay);
  const nothingAtAll = open.length === 0;

  return (
    <View className="gap-2xl">
      {overdue.length + today.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            icon={<Icon name="plan" color={colors.ink} size={26} />}
            title={nothingAtAll ? 'Nothing planned yet' : 'Nothing due today'}
            description={
              nothingAtAll
                ? 'Add your first task with the + button. A title is all it needs.'
                : 'Enjoy the space, or look ahead in Upcoming.'
            }
          />
        </Card>
      ) : (
        <>
          <TaskSection
            title="Overdue"
            tone="danger"
            tasks={overdue}
            onToggle={toggle}
            showDate
            overdue
          />
          <TaskSection title="Today" tasks={today} onToggle={toggle} />
        </>
      )}
      <Button
        title="Completed tasks"
        variant="ghost"
        onPress={() => router.push('/plan/completed')}
      />
    </View>
  );
}
