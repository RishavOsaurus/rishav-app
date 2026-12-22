import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';

type AlarmPackage = typeof import('react-native-alarm-scheduler');

const DELAY_MS = 2 * 60 * 1000;

const pad = (n: number) => String(n).padStart(2, '0');

/** Sets one alarm two minutes ahead and says what happened. */
async function setTestAlarm(): Promise<string> {
  // Loaded on press only: the package needs native code that Expo Go lacks.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const alarms = require('react-native-alarm-scheduler') as AlarmPackage;
  const AlarmScheduler = alarms.default;
  const access = await AlarmScheduler.requestPermissionsAsync();
  if (access.status !== 'authorized') return `The phone didn't allow alarms (${access.status}).`;
  const at = new Date(Date.now() + DELAY_MS);
  await AlarmScheduler.scheduleAlarmAsync({
    id: randomUUID(), // iOS accepts nothing else
    hour: at.getHours(),
    minute: at.getMinutes(),
    timestamp: at.getTime(),
    title: 'Test alarm',
    ios: { alertTitle: 'Test alarm', stopButtonTitle: 'Stop' },
  });
  return `Alarm set for ${pad(at.getHours())}:${pad(at.getMinutes())}:${pad(at.getSeconds())}. Lock the phone, switch it to silent and wait.`;
}

/**
 * TEMPORARY (specs/installed-app): finds out whether a real iPhone alarm rings
 * in an app signed with a free Apple ID. Removed once the answer is known. It
 * never reads or changes real reminders.
 */
export function AlarmTest() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  if (Platform.OS !== 'ios') return null;

  const onPress = async () => {
    setBusy(true);
    try {
      setResult(await setTestAlarm());
    } catch (error) {
      setResult(`The alarm couldn't be set: ${error instanceof Error ? error.message : error}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-sm">
      <Button
        title="Test alarm in 2 minutes"
        variant="secondary"
        loading={busy}
        onPress={onPress}
      />
      {result ? (
        <View accessible accessibilityLiveRegion="polite">
          <ThemedText variant="footnote" tone="muted">
            {result}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}
