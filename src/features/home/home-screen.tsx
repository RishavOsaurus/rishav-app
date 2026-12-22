import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { HomeGoals } from '@/features/growth/components/home-goals';
import { HomeHabits } from '@/features/growth/components/home-habits';
import { HomeBirthdays } from '@/features/people/components/home-birthdays';
import { HomeToday } from '@/features/plan/components/home-today';
import { useCalendar } from '@/lib/calendar/preference';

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

export function HomeScreen() {
  const cal = useCalendar();
  const now = useNow();

  return (
    <Screen edges={['top']}>
      <View className="flex-row items-center justify-between">
        <ThemedText variant="subhead" tone="muted">
          {formatToday(now, cal)}
        </ThemedText>
        <IconButton icon="person" label="Profile" onPress={() => router.push('/profile')} />
      </View>

      <ThemedText variant="large-title" weight="regular" accessibilityRole="header">
        {greetingFor(now)}.{' '}
        <ThemedText variant="large-title" weight="semibold">
          Here&apos;s your day.
        </ThemedText>
      </ThemedText>

      <HomeToday />
      <HomeHabits />
      <HomeGoals />
      <HomeBirthdays />
    </Screen>
  );
}
