import { View } from 'react-native';

import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { TaskSection } from '../components/task-section';
import { groupUpcoming, relativeDayLabel } from '../domain/grouping';
import { useOpenTasks } from '../hooks/use-plan';
import { useToggleTask } from '../hooks/use-toggle-task';

export function UpcomingView() {
  const cal = useCalendar();
  const { colors } = useTheme();
  const { data: open = [], isPending } = useOpenTasks();
  const toggle = useToggleTask();
  const currentDay = useToday();
  if (isPending) return null;

  const today = currentDay;
  const { days, anytime } = groupUpcoming(open, today);

  if (days.length === 0 && anytime.length === 0) {
    return (
      <Card padded={false}>
        <EmptyState
          icon={<Icon name="calendar" color={colors.ink} size={26} />}
          title="Nothing coming up"
          description="Tasks with a future date, and tasks with no date at all, show up here."
        />
      </Card>
    );
  }

  return (
    <View className="gap-2xl">
      {days.map((day) => (
        <TaskSection
          key={day.date}
          title={relativeDayLabel(day.date, today, cal)}
          tasks={day.tasks}
          onToggle={toggle}
        />
      ))}
      <TaskSection title="Anytime" tasks={anytime} onToggle={toggle} />
    </View>
  );
}
