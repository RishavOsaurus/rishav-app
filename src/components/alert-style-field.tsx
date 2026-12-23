import { Linking, Pressable, View } from 'react-native';

import { useAlarmAccess } from '@/lib/alarms/use-alarm-access';
import type { AlertStyle } from '@/lib/notifications/alert-style';

import { ChoicePills } from './choice-pills';
import { ThemedText } from './themed-text';

type AlertStyleFieldProps = {
  value: AlertStyle;
  onChange: (value: AlertStyle) => void;
  /** For screen readers, e.g. "How to remind, today at 15:00". */
  label: string;
};

/**
 * Notification or Alarm. Choosing Alarm asks for the iPhone's permission the
 * first time; if alarms can't ring, it says so and what happens instead.
 */
export function AlertStyleField({ value, onChange, label }: AlertStyleFieldProps) {
  const { access, request } = useAlarmAccess();

  return (
    <View className="gap-sm">
      <ChoicePills
        label={label}
        value={value}
        onChange={(style) => {
          onChange(style);
          if (style === 'alarm') void request();
        }}
        choices={[
          { value: 'notification', label: 'Notification', icon: 'bell' },
          { value: 'alarm', label: 'Alarm', icon: 'alarm' },
        ]}
      />
      {value !== 'alarm' || access === null ? null : access === 'granted' ? (
        <ThemedText variant="footnote" tone="muted">
          Rings out loud, even on silent, until you tap Done or Snooze.
        </ThemedText>
      ) : access === 'unavailable' ? (
        <ThemedText variant="footnote" tone="muted">
          Alarms only ring in the installed iPhone app. Here it arrives as a notification.
        </ThemedText>
      ) : (
        <Pressable
          onPress={() => (access === 'denied' ? void Linking.openSettings() : void request())}
          accessibilityRole="button"
          className="min-h-[44px] justify-center"
        >
          <ThemedText variant="footnote" tone="danger">
            {access === 'denied'
              ? 'Alarms are off for this app, so it arrives as a notification. Tap to open Settings.'
              : 'Your iPhone hasn’t allowed alarms yet. Tap to allow them.'}
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}
