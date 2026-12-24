import { View } from 'react-native';

import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

import { ExportSection } from '@/features/export/export-section';

import { AboutSection } from './about-section';
import { AccountSection } from './account-section';
import { BackupSection } from './backup-section';
import { CalendarPicker } from './calendar-picker';
import { ThemePicker } from './theme-picker';

export function ProfileScreen() {
  return (
    <Screen>
      <View className="gap-sm">
        <ThemedText variant="title-2">Appearance</ThemedText>
        <Card>
          <ThemePicker />
        </Card>
      </View>

      <View className="gap-sm">
        <ThemedText variant="title-2">Calendar</ThemedText>
        <Card>
          <CalendarPicker />
        </Card>
      </View>

      <View className="gap-sm">
        <ThemedText variant="title-2">Backup</ThemedText>
        <BackupSection />
      </View>

      <View className="gap-sm">
        <ThemedText variant="title-2">Your data</ThemedText>
        <ExportSection />
      </View>

      <View className="gap-sm">
        <ThemedText variant="title-2">Account</ThemedText>
        <AccountSection />
      </View>

      <View className="gap-sm">
        <ThemedText variant="title-2">About</ThemedText>
        <AboutSection />
      </View>
    </Screen>
  );
}
