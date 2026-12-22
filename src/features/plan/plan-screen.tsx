import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ChoicePills } from '@/components/choice-pills';
import { Fab, FAB_CLEARANCE } from '@/components/fab';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

import { GoalsView } from '@/features/growth/screens/goals-view';
import { HabitsView } from '@/features/growth/screens/habits-view';

import { CalendarView } from './screens/calendar-view';
import { ProjectsView } from './screens/projects-view';
import { TodayView } from './screens/today-view';
import { UpcomingView } from './screens/upcoming-view';

type View_ = 'today' | 'upcoming' | 'calendar' | 'projects' | 'habits' | 'goals';

/** The Plan tab: Today and Upcoming, with search and a floating "+". */
export function PlanScreen() {
  const [view, setView] = useState<View_>('today');

  return (
    <View className="flex-1 bg-canvas">
      <Screen edges={['top']}>
        <View className="flex-row items-center justify-between">
          <ThemedText variant="large-title" accessibilityRole="header">
            Plan
          </ThemedText>
          <IconButton
            icon="search"
            label="Search tasks"
            onPress={() => router.push('/plan/search')}
          />
        </View>
        <ChoicePills
          kind="tabs"
          label="Plan view"
          scroll
          value={view}
          onChange={setView}
          choices={[
            { value: 'today', label: 'Today' },
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'calendar', label: 'Calendar' },
            { value: 'projects', label: 'Projects' },
            { value: 'habits', label: 'Habits' },
            { value: 'goals', label: 'Goals' },
          ]}
        />
        {view === 'today' ? <TodayView /> : null}
        {view === 'upcoming' ? <UpcomingView /> : null}
        {view === 'calendar' ? <CalendarView /> : null}
        {view === 'projects' ? <ProjectsView /> : null}
        {view === 'habits' ? <HabitsView /> : null}
        {view === 'goals' ? <GoalsView /> : null}
        {/* Room for the floating "+" so it never sits on the last item. */}
        <View
          style={{ height: FAB_CLEARANCE }}
          importantForAccessibility="no"
          accessibilityElementsHidden
        />
      </Screen>
      {view === 'habits' ? (
        <Fab label="New habit" onPress={() => router.push('/habit/new')} />
      ) : view === 'goals' ? (
        <Fab label="New goal" onPress={() => router.push('/goal/new')} />
      ) : (
        <Fab label="New task" onPress={() => router.push('/task/new')} />
      )}
    </View>
  );
}
