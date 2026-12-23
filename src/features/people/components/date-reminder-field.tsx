import { View } from 'react-native';

import { AlertStyleField } from '@/components/alert-style-field';
import { DateTimeField } from '@/components/date-time-field';
import { ThemedText } from '@/components/themed-text';
import type { AlertStyle } from '@/lib/notifications/alert-style';
import { localDateTimeToIso, todayLocal, type LocalTime } from '@/lib/time';

export type DateReminder = { alert_style: AlertStyle; remind_time: LocalTime };

const pad = (n: number) => String(n).padStart(2, '0');

/** How and when a birthday or another yearly date reminds. */
export function DateReminderField({
  value,
  onChange,
}: {
  value: DateReminder;
  onChange: (value: DateReminder) => void;
}) {
  return (
    <View className="gap-sm">
      <AlertStyleField
        label="How to remind"
        value={value.alert_style}
        onChange={(alert_style) => onChange({ ...value, alert_style })}
      />
      <DateTimeField
        label="Remind at"
        mode="time"
        value={new Date(localDateTimeToIso(todayLocal(), value.remind_time))}
        display={value.remind_time}
        onChange={(d) =>
          onChange({ ...value, remind_time: `${pad(d.getHours())}:${pad(d.getMinutes())}` })
        }
      />
      <ThemedText variant="footnote" tone="muted">
        {value.alert_style === 'alarm'
          ? 'The alarm rings on the day. The day before, you get a notification at the same time.'
          : 'You get a notification on the day, and one the day before at the same time.'}
      </ThemedText>
    </View>
  );
}
