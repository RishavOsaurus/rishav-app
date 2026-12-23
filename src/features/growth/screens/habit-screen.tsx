import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/features/plan/components/task-form';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { useCalendar } from '@/lib/calendar/preference';
import { fromParts, parts } from '@/lib/time';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { CountStepper } from '../components/habit-row';
import { Heatmap } from '../components/heatmap';
import {
  isPausedNow,
  pauseHabit,
  resumeHabit,
  rulesOf,
  setHabitArchived,
} from '../data/habits-repo';
import { loggableDays } from '../domain/log-window';
import { isDone, isScheduled, scheduleLabel } from '../domain/schedule';
import { completionRate, heatmap, percentLabel } from '../domain/stats';
import { streakLabel, streaks } from '../domain/streaks';
import { useHabitActions } from '../hooks/use-habit-actions';
import { useHabit, useHabitLogs } from '../hooks/use-growth';
import { habitEditHref } from '../routes';

/** One habit: tick today and the last week, see streaks and the 12-week grid. Pen to edit. */
export function HabitScreen() {
  const cal = useCalendar();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: habit, isPending } = useHabit(id);
  const { data: logs = new Map<string, number>() } = useHabitLogs(id);
  const today = useToday();
  const actions = useHabitActions(today);
  const pause = usePlanWrite((db, paused: boolean) =>
    paused ? pauseHabit(db, id, today) : resumeHabit(db, id, today),
  );
  const archive = usePlanWrite((db, archived: boolean) => setHabitArchived(db, id, archived));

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

  const rules = rulesOf(habit, logs);
  const paused = isPausedNow(habit);
  const archived = habit.archived_at !== null;
  const streak = streaks(rules, logs, today);
  const [y, m] = parts(today);
  const month = completionRate(rules, logs, fromParts(y, m, 1), today, today);
  const allTime = completionRate(rules, logs, rules.start, today, today);
  const counted = habit.target > 1;
  const count = logs.get(today) ?? 0;
  const unit = habit.unit ? ` ${habit.unit}` : '';

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label="Edit habit"
              onPress={() => router.push(habitEditHref(id))}
            />
          ),
        }}
      />

      <View className="gap-xs">
        {paused || archived ? (
          <ThemedText variant="footnote" weight="semibold" tone="muted">
            {archived ? 'ARCHIVED' : 'PAUSED'}
          </ThemedText>
        ) : null}
        <ThemedText variant="title" accessibilityRole="header">
          {habit.name}
        </ThemedText>
        <ThemedText tone="muted">
          {[
            scheduleLabel(rules.schedule),
            counted ? `${habit.target}${unit} a day` : null,
            habit.reminder_time
              ? `${habit.alert_style === 'alarm' ? 'alarm' : 'reminder'} at ${habit.reminder_time}`
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </ThemedText>
      </View>

      {counted && !paused && !archived ? (
        <Card className="flex-row items-center justify-between gap-md">
          <View className="flex-1 gap-xs">
            <ThemedText variant="subhead" tone="muted">
              Today
            </ThemedText>
            <ThemedText
              variant="headline"
              tone={isDone(count, habit.target) ? 'accent' : 'default'}
            >
              {`${count} of ${habit.target}${unit}`}
            </ThemedText>
          </View>
          <CountStepper
            habit={habit}
            count={count}
            onStep={(delta) => actions.step(habit, delta)}
          />
        </Card>
      ) : null}

      <Card className="flex-row flex-wrap gap-y-lg">
        <Stat label="Current streak" value={streakLabel(streak.current, streak.unit)} />
        <Stat label="Best streak" value={streakLabel(streak.best, streak.unit)} />
        <Stat label="This month" value={percentLabel(month)} />
        <Stat label="All time" value={percentLabel(allTime)} />
      </Card>

      {!archived ? (
        <Section title="Last 7 days">
          <DayTicks
            days={loggableDays(today).reverse()}
            isDoneOn={(day) => isDone(logs.get(day) ?? 0, habit.target)}
            isDueOn={(day) => isScheduled(rules.schedule, day)}
            today={today}
            onToggle={(day) => actions.toggle(habit, day)}
          />
        </Section>
      ) : null}

      <Section title="Last 12 weeks">
        <Heatmap columns={heatmap(rules, logs, today, 12, cal)} />
      </Section>

      {habit.description ? (
        <Section title="Notes">
          <ThemedText>{habit.description}</ThemedText>
        </Section>
      ) : null}

      <View className="gap-sm">
        {!archived ? (
          <Button
            title={paused ? 'Resume habit' : 'Pause habit'}
            variant="outline"
            onPress={() => pause.mutate(!paused)}
          />
        ) : null}
        <Button
          title={archived ? 'Bring back from archive' : 'Archive habit'}
          variant="ghost"
          onPress={() => archive.mutate(!archived)}
        />
        {!archived ? (
          <ThemedText variant="footnote" tone="muted" className="text-center">
            {paused
              ? 'While paused, days don’t count and your streak is safe.'
              : 'Pause it while you’re ill or away: your streak won’t break.'}
          </ThemedText>
        ) : null}
      </View>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-1/2 gap-xs pr-md" accessible accessibilityLabel={`${label}: ${value}`}>
      <ThemedText variant="footnote" tone="muted">
        {label}
      </ThemedText>
      <ThemedText variant="headline">{value}</ThemedText>
    </View>
  );
}

/** Today and the 7 days before it, each tickable (forgot to tick yesterday). */
function DayTicks({
  days,
  isDoneOn,
  isDueOn,
  today,
  onToggle,
}: {
  days: string[];
  isDoneOn: (day: string) => boolean;
  isDueOn: (day: string) => boolean;
  today: string;
  onToggle: (day: string) => void;
}) {
  const cal = useCalendar();
  const { colors } = useTheme();
  return (
    <View className="flex-row flex-wrap gap-xs">
      {days.map((day) => {
        const done = isDoneOn(day);
        const label = relativeDayLabel(day, today, cal);
        const short = new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
          weekday: 'narrow',
          timeZone: 'UTC',
        });
        return (
          <Pressable
            key={day}
            onPress={() => onToggle(day)}
            accessibilityRole="checkbox"
            accessibilityLabel={`${label}${isDueOn(day) ? '' : ', not due'}`}
            accessibilityState={{ checked: done }}
            className="min-w-[44px] items-center gap-xs py-xs"
          >
            <ThemedText
              variant="caption"
              tone={day === today ? 'default' : 'muted'}
              weight={day === today ? 'semibold' : 'regular'}
            >
              {short}
            </ThemedText>
            <View
              className={`h-[32px] w-[32px] items-center justify-center rounded-full ${
                done
                  ? 'bg-accent'
                  : isDueOn(day)
                    ? 'border-2 border-border-strong'
                    : 'border border-border'
              }`}
            >
              {done ? <Icon name="check" size={14} color={colors['on-accent']} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
