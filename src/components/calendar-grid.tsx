import { Pressable, View } from 'react-native';

import {
  dayNumber,
  inMonth,
  monthGridDays,
  monthTitle,
  otherSpan,
  shiftMonth,
  spokenDate,
  type MonthRef,
} from '@/lib/calendar/month';
import type { LocalDate } from '@/lib/time';

import { IconButton } from './icon-button';
import { ThemedText } from './themed-text';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

type CalendarGridProps = {
  /** The month shown, in its own calendar (BS or AD). */
  month: MonthRef;
  today: LocalDate;
  selected: LocalDate | null;
  onSelect: (date: LocalDate) => void;
  onMonthChange: (month: MonthRef) => void;
  /** Open tasks per day, for the dots. */
  counts?: Record<LocalDate, number>;
  /** Days that can't be chosen (e.g. after today for "last in touch"). */
  isDisabled?: (date: LocalDate) => boolean;
};

/**
 * A Monday-first month in either calendar. Cells stay quiet (the day's number
 * and a task dot); the other calendar shows as the span under the title, and
 * VoiceOver reads both dates for every day.
 */
export function CalendarGrid({
  month,
  today,
  selected,
  onSelect,
  onMonthChange,
  counts = {},
  isDisabled,
}: CalendarGridProps) {
  const days = monthGridDays(month);
  const weeks = Array.from({ length: days.length / 7 }, (_, w) => days.slice(w * 7, w * 7 + 7));
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const span = otherSpan(month);

  return (
    <View className="gap-md">
      <View className="flex-row items-center justify-between">
        <IconButton
          icon="chevronLeft"
          label="Previous month"
          onPress={() => prev && onMonthChange(prev)}
          disabled={!prev}
        />
        <View
          className="flex-1 items-center"
          accessible
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          accessibilityLabel={span ? `${monthTitle(month)}, ${span}` : monthTitle(month)}
        >
          <ThemedText variant="headline">{monthTitle(month)}</ThemedText>
          {span ? (
            <ThemedText variant="caption" tone="muted">
              {span}
            </ThemedText>
          ) : null}
        </View>
        <IconButton
          icon="chevronRight"
          label="Next month"
          onPress={() => next && onMonthChange(next)}
          disabled={!next}
        />
      </View>

      <View
        className="flex-row"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        {WEEKDAYS.map((d, i) => (
          <ThemedText
            key={i}
            variant="caption"
            tone="faint"
            weight="semibold"
            className="flex-1 text-center"
          >
            {d}
          </ThemedText>
        ))}
      </View>

      <View className="gap-xs">
        {weeks.map((week) => (
          <View key={week[0]} className="flex-row">
            {week.map((date) => {
              const shown = inMonth(date, month);
              const isSelected = date === selected;
              const isToday = date === today;
              const disabled = isDisabled?.(date) ?? false;
              const n = counts[date] ?? 0;
              return (
                <Pressable
                  key={date}
                  onPress={() => onSelect(date)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel={[
                    spokenDate(date, month.cal),
                    isToday ? 'today' : null,
                    n === 0 ? null : n === 1 ? '1 task' : `${n} tasks`,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  accessibilityState={{ selected: isSelected, disabled }}
                  className={`min-h-[48px] flex-1 items-center justify-center ${disabled ? 'opacity-40' : ''}`}
                >
                  <View
                    className={`min-h-[36px] min-w-[36px] items-center justify-center rounded-full px-[4px] ${
                      isSelected ? 'bg-accent' : isToday ? 'border-2 border-accent' : ''
                    }`}
                  >
                    <ThemedText
                      variant="subhead"
                      weight={isSelected || isToday ? 'semibold' : 'regular'}
                      tone={isSelected ? 'on-accent' : shown ? 'default' : 'faint'}
                      maxFontSizeMultiplier={1.6}
                    >
                      {String(dayNumber(date, month.cal))}
                    </ThemedText>
                  </View>
                  <View
                    className={`mt-[3px] h-[5px] w-[5px] rounded-full ${n > 0 ? 'bg-warm' : ''}`}
                  />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
