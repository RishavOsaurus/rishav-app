import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';

import { HabitForm } from '../components/habit-form';
import { createHabit } from '../data/habits-repo';
import type { HabitData } from '../domain/schema';

export function NewHabitScreen() {
  const create = usePlanWrite((db, data: HabitData) => createHabit(db, data));
  return (
    <Screen>
      <HabitForm
        submitLabel="Add habit"
        defaults={{ name: '' }}
        onSubmit={async (data) => {
          await create.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}
