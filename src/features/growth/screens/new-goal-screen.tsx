import { router } from 'expo-router';

import { Screen } from '@/components/screen';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { useCalendar } from '@/lib/calendar/preference';

import { GoalForm } from '../components/goal-form';
import { createGoal } from '../data/goals-repo';
import type { GoalData } from '../domain/schema';
import { goalHref } from '../routes';

export function NewGoalScreen() {
  const cal = useCalendar();
  const create = usePlanWrite((db, data: GoalData) => createGoal(db, { ...data, calendar: cal }));
  return (
    <Screen>
      <GoalForm
        submitLabel="Add goal"
        defaults={{ title: '' }}
        onSubmit={async (data) => {
          const goal = await create.mutateAsync(data);
          // Straight to the goal, where its steps are added.
          router.replace(goalHref(goal.id));
        }}
      />
    </Screen>
  );
}
