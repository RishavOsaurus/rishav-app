import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { ChoicePills } from '@/components/choice-pills';
import { ThemedText } from '@/components/themed-text';

import { BUILT_IN, builtInName, isBuiltIn } from '../domain/categories';
import type { Direction } from '../domain/types';
import { useOwnCategories } from '../hooks/use-money';
import { categoryHref } from '../routes';
import { FieldError } from './field-error';

type CategoryPickerProps = {
  direction: Direction;
  /** A built-in key or the id of one of the owner's own. */
  value: string | null;
  onChange: (value: string) => void;
  /** Categories used lately, offered first. */
  recent: readonly string[];
  error?: string;
};

/** Every category in its group; closes to one line once one is chosen. */
export function CategoryPicker({ direction, value, onChange, recent, error }: CategoryPickerProps) {
  const own = useOwnCategories();
  const [open, setOpen] = useState(value === null);
  const mine = own.active.filter((c) => c.direction === direction);
  const nameOf = (id: string) =>
    isBuiltIn(direction, id) ? builtInName(id) : (own.byId.get(id)?.name ?? null);

  if (value !== null && !open) {
    return (
      <View className="flex-row items-center justify-between gap-md">
        <ThemedText variant="headline" className="flex-1">
          {nameOf(value) ?? 'Other'}
        </ThemedText>
        <Button
          title="Change"
          variant="outline"
          size="compact"
          accessibilityLabel={`Change category, now ${nameOf(value) ?? 'Other'}`}
          onPress={() => setOpen(true)}
        />
      </View>
    );
  }

  const choice = (id: string) => ({ value: id, label: nameOf(id) ?? 'Other' });
  const offered = (id: string) => isBuiltIn(direction, id) || mine.some((c) => c.id === id);
  const lately = recent.filter(offered).slice(0, 4);
  const groups = [
    ...(lately.length > 0 ? [{ title: 'Used lately', ids: lately }] : []),
    ...BUILT_IN[direction].map((g) => ({
      title: g.title,
      ids: g.items.flatMap((b) => [
        b.key,
        ...mine.filter((c) => c.parent === b.key).map((c) => c.id),
      ]),
    })),
    { title: 'Your own', ids: mine.filter((c) => c.parent === null).map((c) => c.id) },
  ].filter((g) => g.ids.length > 0);

  return (
    <View className="gap-lg">
      <FieldError message={error} />
      {groups.map((g) => (
        <View key={g.title} className="gap-sm">
          <ThemedText variant="footnote" tone="muted">
            {g.title}
          </ThemedText>
          <ChoicePills
            label={g.title}
            value={value ?? ''}
            onChange={(id) => {
              onChange(id);
              setOpen(false);
            }}
            choices={g.ids.map(choice)}
          />
        </View>
      ))}
      <Button
        title="New category"
        variant="ghost"
        onPress={() => router.push(categoryHref(direction))}
      />
    </View>
  );
}
