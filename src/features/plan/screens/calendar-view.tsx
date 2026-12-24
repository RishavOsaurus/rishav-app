import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { CalendarGrid } from '@/components/calendar-grid';
import { ThemedText } from '@/components/themed-text';
import { DateOnRow } from '@/features/people/components/date-on-row';
import { useDatesBetween } from '@/features/people/hooks/use-people';
import { formatDate } from '@/lib/calendar/format';
import { holidayNote, holidaysOn } from '@/lib/calendar/holidays';
import { monthGridDays, monthOf, type MonthRef } from '@/lib/calendar/month';
import { useCalendar } from '@/lib/calendar/preference';
import type { LocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';

import { CalendarKey } from '../components/calendar-key';
import { HolidayRow } from '../components/holiday-row';
import { TaskRow } from '../components/task-row';
import { dayMarks } from '../domain/day-marks';
import { relativeDayLabel } from '../domain/grouping';
import { useDoneOn, useMonthCounts, useMonthDone, useTasksOn } from '../hooks/use-plan';
import { useToggleTask } from '../hooks/use-toggle-task';

/** The month at a glance; tap a day to see its holidays, birthdays and tasks. */
export function CalendarView() {
  const cal = useCalendar();
  const today = useToday();
  const [chosen, setChosen] = useState<MonthRef | null>(null);
  const [selected, setSelected] = useState<LocalDate>(today);
  const toggle = useToggleTask();

  // The month in the owner's calendar; switching calendars in Profile jumps back to today's month.
  const shown = chosen?.cal === cal ? chosen : monthOf(today, cal);
  const grid = monthGridDays(shown);
  const from = grid[0] ?? today;
  const to = grid[grid.length - 1] ?? today;
  const { data: open = {} } = useMonthCounts(from, to);
  const { data: finished = {} } = useMonthDone(from, to);
  const { data: people = {} } = useDatesBetween(from, to);
  const { data: chosenDay = {} } = useDatesBetween(selected, selected);
  const marks = dayMarks(grid, { open, done: finished, people });
  const holidays = holidaysOn(selected);
  const dates = chosenDay[selected] ?? [];
  const note = holidayNote(shown);
  const { data: tasks = [] } = useTasksOn(selected);
  const { data: done = [] } = useDoneOn(selected);

  return (
    <View className="gap-xl">
      <View className="rounded-lg border border-rim bg-surface p-md">
        <CalendarGrid
          month={shown}
          today={today}
          selected={selected}
          marks={marks}
          onSelect={setSelected}
          onMonthChange={setChosen}
        />
        <CalendarKey note={note} />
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
        {holidays.map((h) => (
          <HolidayRow key={h.name} holiday={h} />
        ))}
        {dates.map(({ item, years }) => (
          <DateOnRow key={item.id} item={item} years={years} />
        ))}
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
