import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChoicePills } from '@/components/choice-pills';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { PersonRow } from '../components/person-row';
import { UpcomingRow } from '../components/upcoming-row';
import type { PersonItem } from '../data/people-repo';
import { CATEGORIES, CATEGORY_LABELS, type Category } from '../domain/types';
import { usePeople, useUpcoming } from '../hooks/use-people';

type Filter = Category | 'all';

/** Who matches the search (name or relationship) and the group filter. */
export function filterPeople(people: readonly PersonItem[], query: string, filter: Filter) {
  const q = query.trim().toLocaleLowerCase();
  return people.filter(
    (p) =>
      (filter === 'all' || p.category === filter) &&
      (q === '' ||
        p.name.toLocaleLowerCase().includes(q) ||
        (p.relationship ?? '').toLocaleLowerCase().includes(q)),
  );
}

/** Groups people under the first letter of their name, A to Z. */
function byLetter(people: readonly PersonItem[]) {
  const groups = new Map<string, PersonItem[]>();
  for (const p of people) {
    const letter = p.name.charAt(0).toLocaleUpperCase();
    const key = /\p{L}/u.test(letter) ? letter : '#';
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.entries()];
}

/** Everyone: coming up soon, then A to Z with search and a group filter. */
export function PeopleScreen() {
  const { colors } = useTheme();
  const today = useToday();
  const { data: people = [], isPending } = usePeople();
  const { data: soon } = useUpcoming(today, 30);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const shown = useMemo(() => filterPeople(people, query, filter), [people, query, filter]);

  const header = (
    <Stack.Screen
      options={{
        title: 'People',
        headerRight: () => (
          <IconButton icon="add" label="New person" onPress={() => router.push('/person/new')} />
        ),
      }}
    />
  );

  if (isPending) return <Screen>{header}</Screen>;
  if (people.length === 0) {
    return (
      <Screen>
        {header}
        <Card padded={false}>
          <EmptyState
            title="No one here yet"
            description="Add the people who matter: their birthday, how to reach them, and anything worth remembering."
            icon={<Icon name="person" color={colors['ink-muted']} size={28} />}
          >
            <Button title="Add someone" onPress={() => router.push('/person/new')} />
          </EmptyState>
        </Card>
      </Screen>
    );
  }

  const searching = query.trim() !== '' || filter !== 'all';
  const upcoming = (soon?.items ?? []).slice(0, 3);

  return (
    <Screen>
      {header}
      <TextField
        label="Search"
        value={query}
        onChangeText={setQuery}
        placeholder="Name or relationship"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />
      <ChoicePills
        label="Group"
        scroll
        value={filter}
        onChange={setFilter}
        choices={[
          { value: 'all', label: 'Everyone' },
          ...CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] })),
        ]}
      />

      {!searching && upcoming.length > 0 ? (
        <View className="gap-sm">
          <ThemedText variant="subhead" weight="semibold" tone="muted" accessibilityRole="header">
            Coming up
          </ThemedText>
          <Card padded={false} className="p-xs">
            {upcoming.map((entry) => (
              <UpcomingRow key={entry.item.id} entry={entry} today={today} />
            ))}
          </Card>
        </View>
      ) : null}

      {shown.length === 0 ? (
        <ThemedText tone="muted" className="text-center">
          No one matches that.
        </ThemedText>
      ) : (
        byLetter(shown).map(([letter, group]) => (
          <View key={letter} className="gap-sm">
            <ThemedText variant="subhead" weight="semibold" tone="muted" accessibilityRole="header">
              {letter}
            </ThemedText>
            <Card padded={false} className="p-xs">
              {group.map((p) => (
                <PersonRow key={p.id} person={p} />
              ))}
            </Card>
          </View>
        ))
      )}
    </Screen>
  );
}
