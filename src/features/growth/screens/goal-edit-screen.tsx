import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { useCalendar } from '@/lib/calendar/preference';

import { GoalForm } from '../components/goal-form';
import { deleteGoal, updateGoal } from '../data/goals-repo';
import type { GoalData } from '../domain/schema';
import { useGoal } from '../hooks/use-growth';

export function GoalEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: goal, isPending } = useGoal(id);
  const cal = useCalendar();
  const save = usePlanWrite((db, data: GoalData) => updateGoal(db, id, { ...data, calendar: cal }));
  const remove = usePlanWrite((db) => deleteGoal(db, id));

  if (isPending) return <Screen>{null}</Screen>;
  if (!goal) {
    return (
      <Screen>
        <Card padded={false}>
          <EmptyState title="This goal is gone" description="It may have been deleted." />
        </Card>
      </Screen>
    );
  }

  const confirmDelete = () =>
    Alert.alert('Delete this goal?', 'Its steps go with it. Resolutions linked to it stay.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await remove.mutateAsync(undefined);
          router.dismiss(2);
        },
      },
    ]);

  return (
    <Screen>
      <GoalForm
        submitLabel="Save changes"
        defaults={{
          title: goal.title,
          description: goal.description,
          timeframe: goal.timeframe,
          start_date: goal.start_date,
          target_date: goal.target_date,
          target_count: goal.target_count,
          unit: goal.unit,
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
      <Button title="Delete goal" variant="destructive" onPress={confirmDelete} />
    </Screen>
  );
}
