import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { yearOf } from '@/lib/calendar/format';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import { ResolutionForm } from '../components/resolution-form';
import { deleteResolution, updateResolution } from '../data/resolutions-repo';
import type { ResolutionData } from '../domain/schema';
import { useResolution } from '../hooks/use-growth';

export function ResolutionEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: resolution, isPending } = useResolution(id);
  const today = useToday();
  const ownerCal = useCalendar();
  // A resolution stays in the calendar it was written in.
  const cal = resolution?.calendar ?? ownerCal;
  const thisYear = yearOf(today, cal);
  const save = usePlanWrite((db, data: ResolutionData) =>
    updateResolution(db, id, { ...data, calendar: cal }),
  );
  const remove = usePlanWrite((db) => deleteResolution(db, id));

  if (isPending) return <Screen>{null}</Screen>;
  if (!resolution) {
    return (
      <Screen>
        <Card padded={false}>
          <EmptyState title="This resolution is gone" description="It may have been deleted." />
        </Card>
      </Screen>
    );
  }

  const confirmDelete = () =>
    Alert.alert('Delete this resolution?', resolution.title, [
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
      <ResolutionForm
        submitLabel="Save changes"
        years={[...new Set([resolution.year, thisYear, thisYear + 1])].sort()}
        defaults={{
          year: resolution.year,
          title: resolution.title,
          description: resolution.description,
          goal_id: resolution.goal_id,
          habit_ids: resolution.habit_ids,
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
      <Button title="Delete resolution" variant="destructive" onPress={confirmDelete} />
    </Screen>
  );
}
