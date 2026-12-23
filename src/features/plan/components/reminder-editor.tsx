import { Linking, Pressable, View } from 'react-native';

import { AlertStyleField } from '@/components/alert-style-field';
import { ChoicePills } from '@/components/choice-pills';
import { DateField } from '@/components/date-field';
import { DateTimeField } from '@/components/date-time-field';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useCalendar } from '@/lib/calendar/preference';
import type { AlertStyle } from '@/lib/notifications/alert-style';
import type { NotificationAccess } from '@/lib/notifications/permission';
import { localDateTimeToIso, todayLocal, toLocalDate } from '@/lib/time';
import { useTheme } from '@/theme';

import { relativeDayLabel } from '../domain/grouping';
import { defaultReminderTime, reminderPresets } from '../domain/reminder-presets';
import type { TaskRow } from '../domain/types';

const pad = (n: number) => String(n).padStart(2, '0');
export const timeOf = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export type ReminderItem = { key: string; at: Date; alert_style: AlertStyle };

type ReminderEditorProps = {
  due: Pick<TaskRow, 'due_date' | 'due_time'>;
  items: readonly ReminderItem[];
  access: NotificationAccess | null;
  onAdd: (at: Date) => void;
  onChange: (key: string, at: Date) => void;
  onStyle: (key: string, style: AlertStyle) => void;
  onRemove: (key: string) => void;
};

/**
 * Reminders for a task, saved or not yet saved: quick choices based on when
 * it's due, exact date and time per reminder, notification or alarm, delete.
 */
export function ReminderEditor({
  due,
  items,
  access,
  onAdd,
  onChange,
  onStyle,
  onRemove,
}: ReminderEditorProps) {
  const now = new Date();
  const presets = reminderPresets(due, now);

  return (
    <View className="gap-md">
      {access === 'denied' ? (
        <Pressable
          onPress={() => Linking.openSettings()}
          accessibilityRole="button"
          accessibilityHint="Opens Settings"
        >
          <ThemedText variant="footnote" tone="danger">
            Notifications are off for this app, so reminders won’t show. Tap to open Settings.
          </ThemedText>
        </Pressable>
      ) : null}

      {items.map((item) => (
        <ReminderRowView
          key={item.key}
          item={item}
          now={now}
          onChange={onChange}
          onStyle={onStyle}
          onRemove={onRemove}
        />
      ))}

      <ChoicePills
        label="Add a reminder"
        scroll
        value=""
        onChange={(label) => {
          if (label === 'custom') return onAdd(defaultReminderTime(due, now));
          const preset = presets.find((p) => p.label === label);
          if (preset) onAdd(preset.at);
        }}
        choices={[
          ...presets.map((p) => ({ value: p.label, label: p.label, icon: 'bell' as const })),
          { value: 'custom', label: 'Pick a time', icon: 'clock' as const },
        ]}
      />
    </View>
  );
}

function ReminderRowView({
  item,
  now,
  onChange,
  onStyle,
  onRemove,
}: {
  item: ReminderItem;
  now: Date;
  onChange: (key: string, at: Date) => void;
  onStyle: (key: string, style: AlertStyle) => void;
  onRemove: (key: string) => void;
}) {
  const cal = useCalendar();
  const { colors } = useTheme();
  const date = toLocalDate(item.at);
  const time = timeOf(item.at);
  const label = `${relativeDayLabel(date, todayLocal(), cal)} at ${time}`;

  return (
    <View className="flex-row items-center gap-sm rounded-md border border-rim px-md py-xs">
      <View className="flex-1">
        <DateField
          label="Remind on"
          value={date}
          display={relativeDayLabel(date, todayLocal(), cal)}
          onChange={(d) => onChange(item.key, new Date(localDateTimeToIso(d, time)))}
        />
        <DateTimeField
          label="At"
          mode="time"
          value={item.at}
          display={time}
          onChange={(d) => onChange(item.key, new Date(localDateTimeToIso(date, timeOf(d))))}
        />
        {item.at.getTime() <= now.getTime() ? (
          <ThemedText variant="footnote" tone="faint">
            Already passed
          </ThemedText>
        ) : null}
        <View className="py-sm">
          <AlertStyleField
            label={`How to remind, ${label}`}
            value={item.alert_style}
            onChange={(style) => onStyle(item.key, style)}
          />
        </View>
      </View>
      <Pressable
        onPress={() => onRemove(item.key)}
        accessibilityRole="button"
        accessibilityLabel={`Delete reminder ${label}`}
        className="h-[44px] w-[44px] items-center justify-center"
      >
        <Icon name="trash" size={18} color={colors['ink-muted']} />
      </Pressable>
    </View>
  );
}
