import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { yearOf } from '@/lib/calendar/format';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { GoalCard } from '../components/goal-card';
import type { GoalListItem } from '../data/goals-repo';
import { periodFor } from '../domain/progress';
import { percentLabel } from '../domain/stats';
import { RESOLUTION_STATUS_LABELS } from '../domain/types';
import { useGoals, useYearReview } from '../hooks/use-growth';
import { newResolutionHref, resolutionHref } from '../routes';

/** Which heading an active goal sits under today. */
export function goalGroup(
  goal: GoalListItem,
  today: string,
): 'month' | 'year' | 'long' | 'earlier' {
  if (goal.timeframe === 'long') return 'long';
  // Compared in the goal's own calendar, so switching calendars never moves it.
  const current = periodFor(goal.timeframe, today, goal.calendar ?? 'ad');
  if (goal.timeframe === 'month') return goal.period === current ? 'month' : 'earlier';
  return goal.period === current ? 'year' : 'earlier';
}

const GROUPS = [
  ['month', 'This month'],
  ['year', 'This year'],
  ['long', 'Long term'],
  ['earlier', 'From earlier'],
] as const;

/** The Goals view: this year's resolutions, then active goals by timeframe. */
export function GoalsView() {
  const { colors } = useTheme();
  const today = useToday();
  const cal = useCalendar();
  const year = yearOf(today, cal);
  const { data: goals = [], isPending } = useGoals('active');
  const { data: review } = useYearReview(year, today, cal);
  if (isPending) return null;
  const resolutions = review?.resolutions ?? [];

  return (
    <View className="gap-2xl">
      <View className="gap-sm">
        <ThemedText variant="headline" accessibilityRole="header">
          {`Resolutions ${year}`}
        </ThemedText>
        {resolutions.map((r) => (
          <Pressable
            key={r.id}
            onPress={() => router.push(resolutionHref(r.id))}
            accessibilityRole="button"
            accessibilityLabel={[
              r.title,
              RESOLUTION_STATUS_LABELS[r.status],
              r.progress !== null ? percentLabel(r.progress) : null,
            ]
              .filter(Boolean)
              .join(', ')}
            className="gap-sm rounded-lg border border-rim bg-surface p-lg active:bg-sunken"
          >
            <View className="flex-row items-baseline justify-between gap-md">
              <ThemedText weight="medium" className="flex-1">
                {r.title}
              </ThemedText>
              <ThemedText variant="footnote" tone={r.status === 'kept' ? 'accent' : 'muted'}>
                {r.status === 'open' && r.progress !== null
                  ? percentLabel(r.progress)
                  : RESOLUTION_STATUS_LABELS[r.status]}
              </ThemedText>
            </View>
            {r.status === 'open' && r.progress !== null ? (
              <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <ProgressBar value={r.progress} label="" />
              </View>
            ) : null}
          </Pressable>
        ))}
        <Button
          title={resolutions.length === 0 ? `Write a resolution for ${year}` : 'Add a resolution'}
          variant="outline"
          onPress={() => router.push(newResolutionHref(year))}
        />
      </View>

      {goals.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            icon={<Icon name="goal" color={colors.ink} size={26} />}
            title="No goals yet"
            description="Something to achieve this month, this year or someday. Track it with steps or a number."
          >
            <Button
              title="Add a goal"
              variant="secondary"
              onPress={() => router.push('/goal/new')}
            />
          </EmptyState>
        </Card>
      ) : (
        GROUPS.map(([key, title]) => {
          const items = goals.filter((g) => goalGroup(g, today) === key);
          if (items.length === 0) return null;
          return (
            <View key={key} className="gap-sm">
              <ThemedText variant="headline" accessibilityRole="header">
                {title}
                <ThemedText variant="headline" tone="faint">{`  ${items.length}`}</ThemedText>
              </ThemedText>
              {items.map((g) => (
                <GoalCard key={g.id} goal={g} />
              ))}
            </View>
          );
        })
      )}

      <View className="gap-xs">
        <Button
          title="Finished goals"
          variant="ghost"
          onPress={() => router.push('/plan/goals-history')}
        />
        <Button
          title="Year in review"
          variant="ghost"
          onPress={() => router.push('/plan/year-review')}
        />
      </View>
    </View>
  );
}
