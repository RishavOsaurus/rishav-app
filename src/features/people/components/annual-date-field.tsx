import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { CalendarGrid } from '@/components/calendar-grid';
import { ChoicePills } from '@/components/choice-pills';
import { YearStepper } from '@/components/date-field';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { adToBs } from '@/lib/calendar/bs';
import { formatDate, yearOf } from '@/lib/calendar/format';
import { monthOf, type MonthRef } from '@/lib/calendar/month';
import { useCalendar, type CalendarKind } from '@/lib/calendar/preference';
import { parts, type LocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { latestPastYear, occurrenceIn } from '../domain/annual';
import { annualLabel } from '../domain/labels';
import type { AnnualDate } from '../domain/types';

const CALENDARS = [
  { value: 'bs', label: 'Nepali (BS)' },
  { value: 'ad', label: 'English (AD)' },
] as const;

type AnnualDateFieldProps = {
  label: string;
  value: AnnualDate;
  onChange: (value: AnnualDate) => void;
  error?: string;
};

/** A day in `cal` as a yearly date: month and day, and the year when it's known. */
function toAnnual(date: LocalDate, cal: CalendarKind, keepYear: boolean): AnnualDate {
  const bs = cal === 'bs' ? adToBs(date) : null;
  const [y, m, d] = bs ? [bs.year, bs.month, bs.day] : parts(date);
  return { calendar: bs ? 'bs' : 'ad', month: m, day: d, year: keepYear ? y : null };
}

/**
 * A day and month that come round every year, with an optional year, in
 * either calendar: each date keeps the calendar it was picked in (a Nepali
 * birthday comes round on its Nepali day). Opens on our own month grid, with
 * a BS | AD switch and a "Year unknown" switch.
 */
export function AnnualDateField({ label, value, onChange, error }: AnnualDateFieldProps) {
  const { colors } = useTheme();
  const today = useToday();
  const ownerCal = useCalendar();
  const cal = value.calendar ?? 'ad';
  const yearKnown = value.year !== null;
  const [open, setOpen] = useState(false);

  // With no year, show the month as it falls this year.
  const shownYear = value.year ?? yearOf(today, cal);
  const day = occurrenceIn(value, shownYear);
  const [month, setMonth] = useState<MonthRef>(() =>
    day ? monthOf(day, cal) : { cal, year: shownYear, month: value.month },
  );

  const main = annualLabel(value.month, value.day, value.year, cal);
  const other =
    yearKnown && day ? formatDate(day, cal === 'bs' ? 'ad' : 'bs', 'dayMonthYear') : null;

  const toggle = () => {
    if (!open && day) setMonth(monthOf(day, cal));
    setOpen(!open);
  };
  const chooseYear = (next: MonthRef) => {
    setMonth(next);
    onChange({ ...value, calendar: cal, year: next.year });
  };
  const switchCalendar = (next: CalendarKind) => {
    if (next === cal || !day) return;
    const moved = toAnnual(day, next, yearKnown);
    if (moved.calendar !== next) return; // outside the Nepali table
    onChange(moved);
    setMonth(monthOf(day, next));
  };

  return (
    <View className="gap-xs">
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${main}${other ? `, ${other}` : ''}`}
        accessibilityHint={open ? 'Closes the calendar' : 'Opens a calendar to pick a day'}
        accessibilityState={{ expanded: open }}
        className="min-h-[52px] flex-row items-center gap-md"
      >
        <ThemedText tone="muted" className="flex-1">
          {label}
        </ThemedText>
        <View className="items-end">
          <ThemedText weight="semibold">{main}</ThemedText>
          <ThemedText variant="caption" tone="muted">
            {other ?? (cal === 'bs' ? 'Nepali date' : 'English date')}
          </ThemedText>
        </View>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={18} color={colors['ink-muted']} />
      </Pressable>

      {open ? (
        <View className="gap-md rounded-lg border border-rim bg-raised p-md">
          <ChoicePills label="Calendar" value={cal} onChange={switchCalendar} choices={CALENDARS} />
          {/* Always there: choosing a year here means the year is known. */}
          <YearStepper month={month} onChange={chooseYear} />
          <CalendarGrid
            month={month}
            today={today}
            selected={day}
            isDisabled={yearKnown ? (d) => d > today : undefined}
            onMonthChange={setMonth}
            onSelect={(picked) => {
              onChange(toAnnual(picked, month.cal, yearKnown));
              setOpen(false);
            }}
          />
          {cal !== ownerCal ? (
            <ThemedText variant="footnote" tone="muted">
              {`It will come round on its ${cal === 'bs' ? 'Nepali' : 'English'} date each year.`}
            </ThemedText>
          ) : null}
        </View>
      ) : null}

      <View className="min-h-[44px] flex-row items-center justify-between gap-md">
        <ThemedText tone="muted">Year unknown</ThemedText>
        <Switch
          accessibilityLabel={`${label}: year unknown`}
          value={!yearKnown}
          onValueChange={(unknown) =>
            onChange({
              ...value,
              calendar: cal,
              year: unknown ? null : latestPastYear(value, today),
            })
          }
          trackColor={{ true: colors.accent, false: colors.sunken }}
          thumbColor={colors.raised}
        />
      </View>
      {error ? (
        <ThemedText variant="footnote" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}
