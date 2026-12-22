import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { IconButton } from '@/components/icon-button';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/features/plan/components/task-form';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import { CountStepper } from '../components/habit-row';
import { MilestoneList } from '../components/milestone-list';
import { setGoalStatus, stepGoalCount } from '../data/goals-repo';
import { goalProgress, goalProgressLabel } from '../domain/progress';
import { TIMEFRAME_LABELS, type GoalStatus } from '../domain/types';
import { useGoal } from '../hooks/use-growth';
import { goalEditHref } from '../routes';

/** One goal: progress, its number and steps, and achieve or drop it. Pen to edit. */
export function GoalScreen() {
  const cal = useCalendar();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: goal, isPending } = useGoal(id);
  const today = useToday();
  const count = usePlanWrite((db, delta: 1 | -1) => stepGoalCount(db, id, delta));
  const status = usePlanWrite((db, s: GoalStatus) => setGoalStatus(db, id, s));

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

  const steps = { done: goal.milestones_done, total: goal.milestones_total };
  const ratio = goalProgress(goal, steps);
  const label = goalProgressLabel(goal, steps);
  const active = goal.status === 'active';
  const dates = [
    goal.start_date ? `From ${relativeDayLabel(goal.start_date, today, cal)}` : null,
    goal.target_date ? `Target ${relativeDayLabel(goal.target_date, today, cal)}` : null,
  ].filter(Boolean);

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label="Edit goal"
              onPress={() => router.push(goalEditHref(id))}
            />
          ),
        }}
      />

      <View className="gap-xs">
        <ThemedText variant="footnote" weight="semibold" tone={active ? 'muted' : 'accent'}>
          {active
            ? TIMEFRAME_LABELS[goal.timeframe].toUpperCase()
            : goal.status === 'achieved'
              ? 'ACHIEVED'
              : 'DROPPED'}
        </ThemedText>
        <ThemedText variant="title" accessibilityRole="header">
          {goal.title}
        </ThemedText>
        {dates.length > 0 ? <ThemedText tone="muted">{dates.join(' · ')}</ThemedText> : null}
      </View>

      {ratio !== null ? (
        <Card className="gap-md">
          <View className="flex-row items-baseline justify-between">
            <ThemedText variant="headline">{`${Math.round(ratio * 100)}%`}</ThemedText>
            <ThemedText variant="footnote" tone="muted">
              {label}
            </ThemedText>
          </View>
          <ProgressBar value={ratio} label={`${Math.round(ratio * 100)} percent: ${label}`} />
        </Card>
      ) : null}

      {goal.target_count !== null ? (
        <Card className="flex-row items-center justify-between gap-md">
          <View className="flex-1 gap-xs">
            <ThemedText variant="subhead" tone="muted">
              So far
            </ThemedText>
            <ThemedText variant="headline">
              {`${goal.current_count} of ${goal.target_count}${goal.unit ? ` ${goal.unit}` : ''}`}
            </ThemedText>
          </View>
          <CountStepper
            habit={{ name: goal.title, target: goal.target_count, unit: goal.unit }}
            count={goal.current_count}
            onStep={(delta) => count.mutate(delta)}
          />
        </Card>
      ) : null}

      <Section title="Steps">
        <MilestoneList goalId={goal.id} />
      </Section>

      {goal.description ? (
        <Section title="Notes">
          <ThemedText>{goal.description}</ThemedText>
        </Section>
      ) : null}

      {active ? (
        <View className="gap-sm">
          <Button title="Mark achieved" size="lg" onPress={() => status.mutate('achieved')} />
          <Button title="Drop this goal" variant="ghost" onPress={() => status.mutate('dropped')} />
        </View>
      ) : (
        <Button
          title="Make it active again"
          variant="outline"
          onPress={() => status.mutate('active')}
        />
      )}
    </Screen>
  );
}
