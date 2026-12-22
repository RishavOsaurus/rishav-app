import { router, useLocalSearchParams } from 'expo-router';

import { Screen } from '@/components/screen';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { yearOf } from '@/lib/calendar/format';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import { ResolutionForm } from '../components/resolution-form';
import { createResolution } from '../data/resolutions-repo';
import type { ResolutionData } from '../domain/schema';

export function NewResolutionScreen() {
  const params = useLocalSearchParams<{ year?: string }>();
  const cal = useCalendar();
  const thisYear = yearOf(useToday(), cal);
  const asked = Number(params.year);
  const year = Number.isInteger(asked) && asked >= 2000 && asked <= 2100 ? asked : thisYear;
  const create = usePlanWrite((db, data: ResolutionData) =>
    createResolution(db, { ...data, calendar: cal }),
  );
  const years = [...new Set([thisYear, thisYear + 1, year])].sort();
  return (
    <Screen>
      <ResolutionForm
        submitLabel="Add resolution"
        years={years}
        defaults={{ title: '', year }}
        onSubmit={async (data) => {
          await create.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}
