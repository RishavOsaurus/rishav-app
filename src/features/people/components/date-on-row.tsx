import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';

import type { DateWithPerson } from '../data/upcoming-repo';
import { dateTitle, yearsLabel } from '../domain/labels';
import { personHref } from '../routes';
import { Avatar } from './avatar';

/** A birthday or other date on a chosen calendar day. Opens the person. */
export function DateOnRow({ item, years }: { item: DateWithPerson; years: number | null }) {
  const what = [dateTitle(item.kind, item.label), yearsLabel(item.kind, years)]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      onPress={() => router.push(personHref(item.person_id))}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${what}`}
      className="min-h-[52px] flex-row items-center gap-md rounded-lg px-sm py-xs active:bg-sunken"
    >
      <Avatar id={item.person_id} name={item.name} />
      <View className="flex-1 gap-[2px]">
        <ThemedText weight="semibold" numberOfLines={1}>
          {item.name}
        </ThemedText>
        <ThemedText variant="footnote" tone="muted">
          {what}
        </ThemedText>
      </View>
    </Pressable>
  );
}
