import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { formatDate } from '@/lib/calendar/format';
import { useCalendar } from '@/lib/calendar/preference';
import type { LocalDate } from '@/lib/time';

import type { DateWithPerson } from '../data/upcoming-repo';
import type { Upcoming } from '../domain/annual';
import { dateTitle, whenLabel, yearsLabel } from '../domain/labels';
import { personHref } from '../routes';
import { Avatar } from './avatar';

/** A birthday or date coming up: who, what, and when. Opens the person. */
export function UpcomingRow({
  entry,
  today,
}: {
  entry: Upcoming<DateWithPerson>;
  today: LocalDate;
}) {
  const cal = useCalendar();
  const { item } = entry;
  const what = [dateTitle(item.kind, item.label), yearsLabel(item.kind, entry.years)]
    .filter(Boolean)
    .join(' · ');
  const when = whenLabel(entry.on, today, cal);
  const soon = entry.inDays <= 1;

  return (
    <Pressable
      onPress={() => router.push(personHref(item.person_id))}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${what}, ${when}`}
      className="min-h-[60px] flex-row items-center gap-md rounded-lg px-sm py-sm active:bg-sunken"
    >
      <Avatar id={item.person_id} name={item.name} />
      <View className="flex-1 gap-[2px]">
        <ThemedText weight="semibold" numberOfLines={1}>
          {item.name}
        </ThemedText>
        <ThemedText variant="footnote" tone="muted">
          {what}
        </ThemedText>
        <ThemedText variant="footnote" tone="faint">
          {formatDate(entry.on, cal, 'weekdayDayMonth')}
        </ThemedText>
      </View>
      {/* The countdown on its own: a short word or a number, so it never squeezes the name. */}
      {soon ? (
        <ThemedText variant="subhead" weight="semibold" tone="accent">
          {entry.inDays === 0 ? 'Today' : 'Tomorrow'}
        </ThemedText>
      ) : (
        <View className="min-w-[48px] items-center">
          <ThemedText variant="headline" maxFontSizeMultiplier={1.6}>
            {String(entry.inDays)}
          </ThemedText>
          <ThemedText variant="caption" tone="muted">
            days
          </ThemedText>
        </View>
      )}
    </Pressable>
  );
}
