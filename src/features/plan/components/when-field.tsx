import { View } from 'react-native';

import { Button } from '@/components/button';
import { ChoicePills } from '@/components/choice-pills';
import { DateField } from '@/components/date-field';
import { DateTimeField } from '@/components/date-time-field';
import { useCalendar } from '@/lib/calendar/preference';
import { addDays, todayLocal, type LocalDate, type LocalTime } from '@/lib/time';

import { relativeDayLabel } from '../domain/grouping';

type WhenFieldProps = {
  date: LocalDate | null;
  time: LocalTime | null;
  onChange: (date: LocalDate | null, time: LocalTime | null) => void;
};

type Quick = 'none' | 'today' | 'tomorrow' | 'week' | 'pick';

const pad = (n: number) => String(n).padStart(2, '0');
const toPickerTime = (time: LocalTime) => {
  const [h, m] = time.split(':').map(Number);
  const value = new Date();
  value.setHours(h, m, 0, 0);
  return value;
};

/** Due date (quick chips or the phone's date picker) and an optional time. */
export function WhenField({ date, time, onChange }: WhenFieldProps) {
  const cal = useCalendar();
  const today = todayLocal();
  const quick: Quick =
    date === null
      ? 'none'
      : date === today
        ? 'today'
        : date === addDays(today, 1)
          ? 'tomorrow'
          : date === addDays(today, 7)
            ? 'week'
            : 'pick';

  const choose = (choice: Quick) => {
    if (choice === 'none') return onChange(null, null);
    if (choice === 'today') return onChange(today, time);
    if (choice === 'tomorrow') return onChange(addDays(today, 1), time);
    if (choice === 'week') return onChange(addDays(today, 7), time);
    onChange(date ?? today, time);
  };

  return (
    <View className="gap-md">
      <ChoicePills
        label="Due date"
        value={quick}
        onChange={choose}
        choices={[
          { value: 'none', label: 'No date' },
          { value: 'today', label: 'Today' },
          { value: 'tomorrow', label: 'Tomorrow' },
          { value: 'week', label: 'In a week' },
          { value: 'pick', label: 'Pick a date', icon: 'calendar' },
        ]}
      />
      {date ? (
        <View className="gap-sm">
          <DateField
            label="Date"
            value={date}
            display={relativeDayLabel(date, today, cal)}
            onChange={(value) => onChange(value, time)}
          />
          {time ? (
            <View className="flex-row items-center gap-sm">
              <View className="flex-1">
                <DateTimeField
                  label="Time"
                  mode="time"
                  value={toPickerTime(time)}
                  display={time}
                  onChange={(value) =>
                    onChange(date, `${pad(value.getHours())}:${pad(value.getMinutes())}`)
                  }
                />
              </View>
              <Button
                title="Remove"
                variant="ghost"
                onPress={() => onChange(date, null)}
                accessibilityLabel="Remove time"
              />
            </View>
          ) : (
            <Button title="Add a time" variant="outline" onPress={() => onChange(date, '09:00')} />
          )}
        </View>
      ) : null}
    </View>
  );
}
