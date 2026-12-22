import { View } from 'react-native';

import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { useTheme } from '@/theme';

import { TaskRow } from '../components/task-row';
import { useCompletedTasks } from '../hooks/use-plan';
import { useToggleTask } from '../hooks/use-toggle-task';

/** Finished tasks, newest first. Ticking one again brings it back. */
export function CompletedScreen() {
  const { colors } = useTheme();
  const { data: done = [], isPending } = useCompletedTasks();
  const toggle = useToggleTask();
  if (isPending) return <Screen>{null}</Screen>;

  return (
    <Screen>
      {done.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            icon={<Icon name="check" color={colors.ink} size={26} />}
            title="Nothing completed yet"
            description="Tasks you tick off are kept here as a record of what you've done."
          />
        </Card>
      ) : (
        <View className="gap-sm">
          {done.map((task) => (
            <TaskRow key={task.id} task={task} onToggle={toggle} />
          ))}
        </View>
      )}
    </Screen>
  );
}
