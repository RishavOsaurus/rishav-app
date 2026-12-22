import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Card } from '@/components/card';
import { ChoicePills } from '@/components/choice-pills';
import { EmptyState } from '@/components/empty-state';
import { IconButton } from '@/components/icon-button';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/features/plan/components/task-form';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { yearOf } from '@/lib/calendar/format';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import { GoalCard } from '../components/goal-card';
import { setResolutionStatus } from '../data/resolutions-repo';
import { percentLabel } from '../domain/stats';
import { RESOLUTION_STATUS_LABELS, type ResolutionStatus } from '../domain/types';
import { useGoal, useResolution, useYearReview } from '../hooks/use-growth';
import { habitHref, resolutionEditHref } from '../routes';
import { Button } from '@/components/button';

const STATUSES: ResolutionStatus[] = ['open', 'kept', 'not_kept'];

/** One resolution: how it's going, what's linked, and kept or not. Pen to edit. */
export function ResolutionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: resolution, isPending } = useResolution(id);
  const today = useToday();
  const ownerCal = useCalendar();
  const cal = resolution?.calendar ?? ownerCal;
  const { data: review } = useYearReview(resolution?.year ?? yearOf(today, cal), today, cal);
  const { data: goal } = useGoal(resolution?.goal_id ?? '');
  const status = usePlanWrite((db, s: ResolutionStatus) => setResolutionStatus(db, id, s));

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

  const progress = review?.resolutions.find((r) => r.id === id)?.progress ?? null;
  const habits = (review?.habits ?? []).filter((h) => resolution.habit_ids.includes(h.habit.id));

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label="Edit resolution"
              onPress={() => router.push(resolutionEditHref(id))}
            />
          ),
        }}
      />
      <View className="gap-xs">
        <ThemedText variant="footnote" weight="semibold" tone="muted">
          {`RESOLUTION ${resolution.year}`}
        </ThemedText>
        <ThemedText variant="title" accessibilityRole="header">
          {resolution.title}
        </ThemedText>
      </View>

      {progress !== null ? (
        <Card className="gap-md">
          <ThemedText variant="headline">{percentLabel(progress)}</ThemedText>
          <ProgressBar value={progress} label={`${percentLabel(progress)} of the way`} />
        </Card>
      ) : null}

      <Section title="Status">
        <ChoicePills
          label="Status"
          value={resolution.status}
          onChange={(s) => status.mutate(s)}
          choices={STATUSES.map((s) => ({ value: s, label: RESOLUTION_STATUS_LABELS[s] }))}
        />
      </Section>

      {goal ? (
        <Section title="Goal">
          <GoalCard goal={goal} />
        </Section>
      ) : null}

      {habits.length > 0 ? (
        <Section title={`Habits in ${resolution.year}`}>
          {habits.map((h) => (
            <Button
              key={h.habit.id}
              title={`${h.habit.name} · ${percentLabel(h.rate)}`}
              variant="outline"
              onPress={() => router.push(habitHref(h.habit.id))}
            />
          ))}
        </Section>
      ) : null}

      {resolution.description ? (
        <Section title="Notes">
          <ThemedText>{resolution.description}</ThemedText>
        </Section>
      ) : null}
    </Screen>
  );
}
