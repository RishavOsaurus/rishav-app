import { useState } from 'react';
import { Keyboard, Pressable, TextInput, View } from 'react-native';

import { formatDate } from '@/lib/calendar/format';
import { BS_RANGE_NOTE, monthExists, monthOf, type MonthRef } from '@/lib/calendar/month';
import { useCalendar, type CalendarKind } from '@/lib/calendar/preference';
import type { LocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { CalendarGrid } from './calendar-grid';
import { ChoicePills } from './choice-pills';
import { Icon } from './icon';
import { IconButton } from './icon-button';
import { ThemedText } from './themed-text';

type DateFieldProps = {
  label: string;
  value: LocalDate;
  onChange: (value: LocalDate) => void;
  /** The main line, e.g. "Today" or "Wed 1 Poush". Defaults to the full date. */
  display?: string;
  /** Days that can't be chosen. */
  isDisabled?: (date: LocalDate) => boolean;
};

const CALENDARS = [
  { value: 'bs', label: 'Nepali (BS)' },
  { value: 'ad', label: 'English (AD)' },
] as const;

/**
 * A date picked on our own month grid, so it works in both calendars. Opens
 * in the owner's calendar with a one-tap switch, and always shows the date in
 * both: "Poush 1, 2083 · 16 Dec 2026".
 */
export function DateField({ label, value, onChange, display, isDisabled }: DateFieldProps) {
  const cal = useCalendar();
  const today = useToday();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [panelCal, setPanelCal] = useState<CalendarKind>(cal);
  const [month, setMonth] = useState<MonthRef>(() => monthOf(value, cal));

  const other: CalendarKind = cal === 'bs' ? 'ad' : 'bs';
  const both = `${formatDate(value, cal, 'dayMonthYear')} · ${formatDate(value, other, 'dayMonthYear')}`;
  const main = display ?? formatDate(value, cal, 'dayMonthYear');

  const toggle = () => {
    if (!open) {
      setPanelCal(cal);
      setMonth(monthOf(value, cal));
    }
    setOpen(!open);
  };
  const switchCalendar = (next: CalendarKind) => {
    setPanelCal(next);
    setMonth(monthOf(value, next));
  };
  const outOfRange = panelCal === 'bs' && month.cal !== 'bs';

  return (
    <View className="gap-sm">
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${main}, ${both}`}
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
            {display ? both : formatDate(value, other, 'dayMonthYear')}
          </ThemedText>
        </View>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={18} color={colors['ink-muted']} />
      </Pressable>

      {open ? (
        <View className="gap-md rounded-lg border border-rim bg-raised p-md">
          <ChoicePills
            label="Calendar"
            value={panelCal}
            onChange={switchCalendar}
            choices={CALENDARS}
          />
          <YearStepper month={month} onChange={setMonth} />
          {outOfRange ? (
            <ThemedText variant="footnote" tone="muted">
              {`This day is outside the Nepali calendar range. ${BS_RANGE_NOTE}`}
            </ThemedText>
          ) : null}
          <CalendarGrid
            month={month}
            today={today}
            selected={value}
            isDisabled={isDisabled}
            onMonthChange={setMonth}
            onSelect={(date) => {
              onChange(date);
              setOpen(false);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Jump a year at a time, or type one (handy for birthdays decades back). */
export function YearStepper({
  month,
  onChange,
}: {
  month: MonthRef;
  onChange: (m: MonthRef) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const go = (year: number) => {
    const next = { ...month, year };
    if (monthExists(next)) onChange(next);
  };
  const unit = month.cal === 'bs' ? 'BS' : 'AD';
  return (
    <View className="flex-row items-center justify-center gap-md">
      <IconButton
        icon="chevronLeft"
        label="Previous year"
        disabled={!monthExists({ ...month, year: month.year - 1 })}
        onPress={() => go(month.year - 1)}
      />
      <TextInput
        value={typed ?? String(month.year)}
        onChangeText={(text) => {
          // The iPhone number pad has no Done key: a full year jumps at once.
          if (/^\d{4}$/.test(text)) {
            go(Number(text));
            setTyped(null);
            Keyboard.dismiss();
          } else {
            setTyped(text);
          }
        }}
        onFocus={() => setTyped('')}
        onEndEditing={() => {
          const year = Number(typed);
          if (Number.isInteger(year)) go(year);
          setTyped(null);
        }}
        keyboardType="number-pad"
        returnKeyType="done"
        maxLength={4}
        accessibilityLabel={`Year, ${month.year} ${unit}`}
        accessibilityHint="Type a year to jump to it"
        className="min-h-[44px] min-w-[88px] rounded-md border border-border-strong bg-surface px-md text-center font-sans-semibold text-body text-ink"
      />
      <IconButton
        icon="chevronRight"
        label="Next year"
        disabled={!monthExists({ ...month, year: month.year + 1 })}
        onPress={() => go(month.year + 1)}
      />
    </View>
  );
}
