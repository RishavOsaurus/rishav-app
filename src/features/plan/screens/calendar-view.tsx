import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { CalendarGrid } from '@/components/calendar-grid';
import { ThemedText } from '@/components/themed-text';
import { formatDate } from '@/lib/calendar/format';
import { monthGridDays, monthOf, type MonthRef } from '@/lib/calendar/month';
import { useCalendar } from '@/lib/calendar/preference';
import type { LocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';

import { TaskRow } from '../components/task-row';
import { relativeDayLabel } from '../domain/grouping';
import { useDoneOn, useMonthCounts, useTasksOn } from '../hooks/use-plan';
import { useToggleTask } from '../hooks/use-toggle-task';

/** The month at a glance; tap a day to see and add its tasks. */
export function CalendarView() {
  const cal = useCalendar();
  const today = useToday();
  const [chosen, setChosen] = useState<MonthRef | null>(null);
  const [selected, setSelected] = useState<LocalDate>(today);
  const toggle = useToggleTask();

  // The month in the owner's calendar; switching calendars in Profile jumps back to today's month.
  const shown = chosen?.cal === cal ? chosen : monthOf(today, cal);
  const grid = monthGridDays(shown);
  const { data: counts = {} } = useMonthCounts(grid[0] ?? today, grid[grid.length - 1] ?? today);
  const { data: tasks = [] } = useTasksOn(selected);
  const { data: done = [] } = useDoneOn(selected);

  return (
    <View className="gap-xl">
      <View className="rounded-lg border border-rim bg-surface p-md">
        <CalendarGrid
          month={shown}
          today={today}
          selected={selected}
          counts={counts}
          onSelect={setSelected}
          onMonthChange={setChosen}
        />
      </View>
      <View className="gap-sm">
        <View>
          <ThemedText variant="headline" accessibilityRole="header">
            {relativeDayLabel(selected, today, cal)}
          </ThemedText>
          <ThemedText variant="footnote" tone="muted">
            {`${formatDate(selected, cal, 'dayMonthYear')} · ${formatDate(selected, cal === 'bs' ? 'ad' : 'bs', 'dayMonthYear')}`}
          </ThemedText>
        </View>
        {tasks.length === 0 ? (
          <ThemedText tone="muted">
            {done.length === 0 ? 'Nothing due this day.' : 'Nothing left to do this day.'}
          </ThemedText>
        ) : (
          tasks.map((task) => (
            <TaskRow key={task.id} task={task} onToggle={toggle} showDate={false} />
          ))
        )}
        {done.length > 0 ? (
          <View className="gap-sm pt-sm">
            <ThemedText variant="subhead" weight="semibold" tone="muted" accessibilityRole="header">
              {`Done  ${done.length}`}
            </ThemedText>
            {done.map((task) => (
              <TaskRow key={task.id} task={task} onToggle={toggle} showDate={false} />
            ))}
          </View>
        ) : null}
        <Button
          title="Add a task on this day"
          variant="outline"
          onPress={() => router.push({ pathname: '/task/new', params: { date: selected } })}
        />
      </View>
    </View>
  );
}
