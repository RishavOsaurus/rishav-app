import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

import type { PersonItem } from '../data/people-repo';
import { annualLabel } from '../domain/labels';
import { CATEGORY_LABELS } from '../domain/types';
import { personHref } from '../routes';
import { Avatar } from './avatar';

/** One person in a list: initials, name, relationship and birthday. Opens their page. */
export function PersonRow({ person }: { person: PersonItem }) {
  const { colors } = useTheme();
  const about = person.relationship ?? CATEGORY_LABELS[person.category];
  const birthday = person.birthday
    ? `Birthday ${annualLabel(person.birthday.month, person.birthday.day, null, person.birthday.calendar)}`
    : null;
  const detail = [about, birthday].filter(Boolean).join(' · ');

  return (
    <Pressable
      onPress={() => router.push(personHref(person.id))}
      accessibilityRole="button"
      accessibilityLabel={`${person.name}, ${detail}`}
      className="min-h-[60px] flex-row items-center gap-md rounded-lg px-sm py-sm active:bg-sunken"
    >
      <Avatar id={person.id} name={person.name} />
      <View className="flex-1 gap-xs">
        <ThemedText weight="semibold">{person.name}</ThemedText>
        <ThemedText variant="footnote" tone="muted">
          {detail}
        </ThemedText>
      </View>
      <Icon name="chevronRight" color={colors['ink-faint']} size={16} />
    </Pressable>
  );
}
