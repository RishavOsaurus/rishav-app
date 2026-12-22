import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { useTheme } from '@/theme';

import { ThemedText } from './themed-text';

type DateTimeFieldProps = {
  label: string;
  mode: 'date' | 'time';
  value: Date;
  onChange: (value: Date) => void;
  /** Shown on Android's button, e.g. "Wed 16 Dec" or "09:30". */
  display: string;
};

/**
 * The phone's own date or time picker: a compact native control on iPhone,
 * a button that opens the Material dialog on Android.
 */
export function DateTimeField({ label, mode, value, onChange, display }: DateTimeFieldProps) {
  const { colors, scheme } = useTheme();
  const [open, setOpen] = useState(false);

  if (Platform.OS === 'ios') {
    return (
      <View className="min-h-[44px] flex-row items-center justify-between gap-md">
        <ThemedText tone="muted">{label}</ThemedText>
        <DateTimePicker
          value={value}
          mode={mode}
          display="compact"
          accentColor={colors.accent}
          themeVariant={scheme}
          onValueChange={(_event, date) => date && onChange(date)}
        />
      </View>
    );
  }

  return (
    <View>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${display}`}
        className="min-h-[44px] flex-row items-center justify-between gap-md"
      >
        <ThemedText tone="muted">{label}</ThemedText>
        <ThemedText weight="semibold">{display}</ThemedText>
      </Pressable>
      {open ? (
        <DateTimePicker
          value={value}
          mode={mode}
          presentation="dialog"
          onValueChange={(_event, date) => {
            setOpen(false);
            if (date) onChange(date);
          }}
          onDismiss={() => setOpen(false)}
        />
      ) : null}
    </View>
  );
}
