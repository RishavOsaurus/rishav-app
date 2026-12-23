import { View } from 'react-native';

import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { useCalendar } from '@/lib/calendar/preference';

import { runningApp } from './running-app';
import { versionLines } from './version-lines';

/** Which app version is running, and whether an update has arrived. */
export function AboutSection() {
  const cal = useCalendar();
  const running = runningApp();
  const lines = versionLines(running, cal);

  return (
    <Card>
      <View accessible>
        <ThemedText weight="medium">{lines.version}</ThemedText>
        <ThemedText tone="muted" variant="subhead">
          {lines.source}
        </ThemedText>
      </View>
    </Card>
  );
}
