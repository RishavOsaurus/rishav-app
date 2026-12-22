import { View } from 'react-native';

import { Button } from '@/components/button';
import { DateField } from '@/components/date-field';
import { useCalendar } from '@/lib/calendar/preference';
import { todayLocal, type LocalDate } from '@/lib/time';

import { relativeDayLabel } from '../domain/grouping';

type OptionalDateFieldProps = {
  label: string;
  value: LocalDate | null;
  onChange: (value: LocalDate | null) => void;
};

/** A date that may be left empty: "Add a target date", then the phone's picker. */
export function OptionalDateField({ label, value, onChange }: OptionalDateFieldProps) {
  const cal = useCalendar();
  if (!value) {
    return (
      <Button
        title={`Add a ${label.toLowerCase()}`}
        variant="outline"
        onPress={() => onChange(todayLocal())}
      />
    );
  }
  return (
    <View className="flex-row items-center gap-sm">
      <View className="flex-1">
        <DateField
          label={label}
          value={value}
          display={relativeDayLabel(value, todayLocal(), cal)}
          onChange={onChange}
        />
      </View>
      <Button
        title="Remove"
        variant="ghost"
        accessibilityLabel={`Remove ${label.toLowerCase()}`}
        onPress={() => onChange(null)}
      />
    </View>
  );
}
