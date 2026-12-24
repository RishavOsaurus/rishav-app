import { router } from 'expo-router';
import { useEffect, useState, type ComponentType } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { HomeGoals } from '@/features/growth/components/home-goals';
import { HomeHabits } from '@/features/growth/components/home-habits';
import { HomeBirthdays } from '@/features/people/components/home-birthdays';
import { HomeMoney } from '@/features/money/components/home-money';
import { HomeToday } from '@/features/plan/components/home-today';
import { useCalendar } from '@/lib/calendar/preference';

import { useHomeLayout, type BlockId } from './blocks';
import {
  HomeBudgets,
  HomeDocuments,
  HomeJournal,
  HomeNotes,
  HomeReminders,
  HomeUpcoming,
} from './components/home-lists';
import { QuickAdd } from './components/quick-add';
import { formatToday, greetingFor } from './greeting';

/** Re-render once a minute so the greeting and date stay right if the app stays open. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const CONTENT: Record<BlockId, ComponentType<{ now: Date }>> = {
  quick: QuickAdd,
  today: HomeToday,
  habits: HomeHabits,
  upcoming: HomeUpcoming,
  reminders: HomeReminders,
  goals: HomeGoals,
  money: HomeMoney,
  budgets: HomeBudgets,
  birthdays: HomeBirthdays,
  documents: HomeDocuments,
  notes: HomeNotes,
  journal: HomeJournal,
};

export function HomeScreen() {
  const { order, hidden } = useHomeLayout();
  const cal = useCalendar();
  const now = useNow();

  return (
    <Screen edges={['top']}>
      <View className="flex-row items-center justify-between">
        <ThemedText variant="subhead" tone="muted">
          {formatToday(now, cal)}
        </ThemedText>
        <View className="flex-row gap-sm">
          <IconButton
            icon="search"
            label="Search everything"
            onPress={() => router.push('/search')}
          />
          <IconButton icon="person" label="Profile" onPress={() => router.push('/profile')} />
        </View>
      </View>

      <ThemedText variant="large-title" weight="regular" accessibilityRole="header">
        {greetingFor(now)}.{' '}
        <ThemedText variant="large-title" weight="semibold">
          Here&apos;s your day.
        </ThemedText>
      </ThemedText>

      {order
        .filter((id) => !hidden.includes(id))
        .map((id) => {
          const Block = CONTENT[id];
          return <Block key={id} now={now} />;
        })}
      <Button
        title="Change what Home shows"
        variant="ghost"
        onPress={() => router.push('/home-blocks')}
      />
    </Screen>
  );
}
