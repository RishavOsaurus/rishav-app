import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { useCalendar } from '@/lib/calendar/preference';
import { todayLocal } from '@/lib/time';

import type { GoalListItem } from '../data/goals-repo';
import { goalProgress, goalProgressLabel } from '../domain/progress';
import { goalHref } from '../routes';

/** A goal with its progress; tap to open. */
export function GoalCard({ goal }: { goal: GoalListItem }) {
  const cal = useCalendar();
  const steps = { done: goal.milestones_done, total: goal.milestones_total };
  const ratio = goalProgress(goal, steps);
  const label = goalProgressLabel(goal, steps);
  const status =
    goal.status === 'achieved' ? 'Achieved' : goal.status === 'dropped' ? 'Dropped' : null;
  const meta = [
    status,
    goal.target_date && goal.status === 'active'
      ? `Target ${relativeDayLabel(goal.target_date, todayLocal(), cal)}`
      : null,
  ].filter(Boolean);

  return (
    <Pressable
      onPress={() => router.push(goalHref(goal.id))}
      accessibilityRole="button"
      accessibilityLabel={[goal.title, ...meta, label].filter(Boolean).join(', ')}
      className="gap-md rounded-lg border border-rim bg-surface p-lg active:bg-sunken"
    >
      <View className="flex-row items-baseline justify-between gap-md">
        <ThemedText variant="headline" numberOfLines={2} className="flex-1">
          {goal.title}
        </ThemedText>
        {ratio !== null ? (
          <ThemedText variant="footnote" tone="muted">
            {`${Math.round(ratio * 100)}%`}
          </ThemedText>
        ) : null}
      </View>
      {ratio !== null ? (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <ProgressBar value={ratio} label={label ?? ''} />
        </View>
      ) : null}
      {label || meta.length > 0 ? (
        <ThemedText variant="footnote" tone="muted">
          {[label, ...meta].filter(Boolean).join(' · ')}
        </ThemedText>
      ) : null}
    </Pressable>
  );
}
