import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { useToday } from '@/lib/use-today';

import { useUpcoming } from '../hooks/use-people';
import { UpcomingRow } from './upcoming-row';

export const HOME_UPCOMING_DAYS = 30;
export const HOME_UPCOMING_MAX = 5;

/** Home's birthdays block: the next 30 days, at most 5, and a way to everyone. */
export function HomeBirthdays() {
  const today = useToday();
  const { data, isPending } = useUpcoming(today, HOME_UPCOMING_DAYS);
  if (isPending || !data) return null;
  const items = data.items.slice(0, HOME_UPCOMING_MAX);

  return (
    <View className="gap-sm">
      <View className="flex-row items-center justify-between">
        <ThemedText variant="headline" accessibilityRole="header">
          Upcoming birthdays
        </ThemedText>
        {data.any ? (
          <Button
            title="See all"
            variant="ghost"
            size="compact"
            accessibilityLabel="See all people"
            onPress={() => router.push('/people')}
          />
        ) : null}
      </View>
      {!data.any ? (
        <Card className="gap-md">
          <ThemedText tone="muted">
            Keep birthdays and anniversaries here, and get a nudge the day before.
          </ThemedText>
          <Button
            title="Add someone"
            variant="secondary"
            onPress={() => router.push('/person/new')}
          />
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <ThemedText tone="muted">No birthdays in the next 30 days.</ThemedText>
        </Card>
      ) : (
        <Card padded={false} className="p-xs">
          {items.map((entry) => (
            <UpcomingRow key={entry.item.id} entry={entry} today={today} />
          ))}
        </Card>
      )}
    </View>
  );
}
