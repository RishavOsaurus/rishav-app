import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';

import { HabitForm } from '../components/habit-form';
import { deleteHabit, updateHabit } from '../data/habits-repo';
import { parseSchedule } from '../domain/schedule';
import type { HabitData } from '../domain/schema';
import { useHabit } from '../hooks/use-growth';

export function HabitEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: habit, isPending } = useHabit(id);
  const save = usePlanWrite((db, data: HabitData) => updateHabit(db, id, data));
  const remove = usePlanWrite((db) => deleteHabit(db, id));

  if (isPending) return <Screen>{null}</Screen>;
  if (!habit) {
    return (
      <Screen>
        <Card padded={false}>
          <EmptyState title="This habit is gone" description="It may have been deleted." />
        </Card>
      </Screen>
    );
  }

  const confirmDelete = () =>
    Alert.alert(
      'Delete this habit?',
      'Its history and streaks go with it. To keep them, archive it instead.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await remove.mutateAsync(undefined);
            router.dismiss(2);
          },
        },
      ],
    );

  return (
    <Screen>
      <HabitForm
        submitLabel="Save changes"
        defaults={{
          name: habit.name,
          description: habit.description,
          target: habit.target,
          unit: habit.unit,
          schedule: parseSchedule(habit.schedule),
          reminder_time: habit.reminder_time,
          alert_style: habit.alert_style,
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
      <Button title="Delete habit" variant="destructive" onPress={confirmDelete} />
    </Screen>
  );
}
