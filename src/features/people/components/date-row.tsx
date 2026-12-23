import { Pressable, Switch, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useCalendar } from '@/lib/calendar/preference';
import type { LocalDate } from '@/lib/time';
import { useTheme } from '@/theme';

import { nextOccurrence, yearsAt } from '../domain/annual';
import { annualLabel, dateTitle, whenLabel, yearsLabel } from '../domain/labels';
import type { ImportantDateRow } from '../domain/types';

type DateRowProps = {
  date: ImportantDateRow;
  today: LocalDate;
  /** Reminders are off for the whole person: the switch shows that and is disabled. */
  personRemindOff: boolean;
  onPress: () => void;
  onRemind: (on: boolean) => void;
};

/** A birthday or important date: what, when next, and its reminder switch. */
export function DateRow({ date, today, personRemindOff, onPress, onRemind }: DateRowProps) {
  const cal = useCalendar();
  const { colors } = useTheme();
  const title = dateTitle(date.kind, date.label);
  const next = nextOccurrence(date, today);
  const years = next ? yearsLabel(date.kind, yearsAt(date.year, next, date.calendar)) : null;
  const detail = [
    annualLabel(date.month, date.day, date.year, date.calendar),
    years,
    next ? whenLabel(next, today, cal) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const reminder = `${date.alert_style === 'alarm' ? 'Alarm' : 'Reminder'} at ${date.remind_time}`;
  const reminds = date.remind === 1 && !personRemindOff;

  return (
    <View className="min-h-[60px] flex-row items-center gap-md">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${detail}${reminds ? `, ${reminder.toLowerCase()}` : ''}`}
        accessibilityHint="Opens it to edit"
        className="flex-1 gap-xs rounded-lg py-sm active:bg-sunken"
      >
        <ThemedText weight="semibold">{title}</ThemedText>
        <ThemedText variant="footnote" tone="muted">
          {detail}
        </ThemedText>
        {reminds ? (
          <ThemedText variant="footnote" tone="muted">
            {reminder}
          </ThemedText>
        ) : null}
      </Pressable>
      <Switch
        accessibilityLabel={`Remind me about ${title.toLowerCase()}`}
        value={date.remind === 1 && !personRemindOff}
        disabled={personRemindOff}
        onValueChange={onRemind}
        trackColor={{ true: colors.accent, false: colors.sunken }}
        thumbColor={colors.raised}
      />
    </View>
  );
}
