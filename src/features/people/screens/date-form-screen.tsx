import { zodResolver } from '@hookform/resolvers/zod';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Alert, View } from 'react-native';

import { Button } from '@/components/button';
import { ChoicePills } from '@/components/choice-pills';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { Section } from '@/features/plan/components/task-form';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { useCalendar } from '@/lib/calendar/preference';
import { todayLocal } from '@/lib/time';

import { AnnualDateField } from '../components/annual-date-field';
import { DateReminderField } from '../components/date-reminder-field';
import { addDate, deleteDate, updateDate } from '../data/dates-repo';
import { startingAnnualDate } from '../domain/annual';
import {
  dateInputSchema,
  DEFAULT_REMIND_TIME,
  type DateData,
  type DateInput,
} from '../domain/schema';
import type { ImportantDateRow } from '../domain/types';
import { useImportantDate } from '../hooks/use-people';

/** Add or edit an anniversary or a custom date for a person. */
export function DateFormScreen() {
  const { id, dateId } = useLocalSearchParams<{ id: string; dateId?: string }>();
  const { data: existing, isPending } = useImportantDate(dateId);
  if (dateId && isPending) return <Screen>{null}</Screen>;
  return <DateForm personId={id} existing={dateId ? (existing ?? null) : null} />;
}

function DateForm({ personId, existing }: { personId: string; existing: ImportantDateRow | null }) {
  const save = usePlanWrite((db, data: DateData) =>
    existing ? updateDate(db, existing.id, data) : addDate(db, personId, data),
  );
  const cal = useCalendar();
  const remove = usePlanWrite(async (db) => {
    if (existing) await deleteDate(db, existing.id);
  });
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DateInput, unknown, DateData>({
    resolver: zodResolver(dateInputSchema),
    defaultValues: existing
      ? {
          kind: existing.kind === 'custom' ? 'custom' : 'anniversary',
          label: existing.label,
          date: {
            calendar: existing.calendar,
            month: existing.month,
            day: existing.day,
            year: existing.year,
          },
          alert_style: existing.alert_style,
          remind_time: existing.remind_time,
        }
      : {
          kind: 'anniversary',
          label: null,
          date: startingAnnualDate(cal, todayLocal()),
          alert_style: 'notification',
          remind_time: DEFAULT_REMIND_TIME,
        },
  });
  const kind = useWatch({ control, name: 'kind' });
  const alertStyle = useWatch({ control, name: 'alert_style' });
  const remindTime = useWatch({ control, name: 'remind_time' });

  const confirmDelete = () =>
    Alert.alert('Delete this date?', 'Its reminders stop too.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await remove.mutateAsync(undefined);
          router.back();
        },
      },
    ]);

  return (
    <Screen>
      <Stack.Screen options={{ title: existing ? 'Edit date' : 'New date' }} />
      <View className="gap-2xl">
        <Section title="What">
          <Controller
            control={control}
            name="kind"
            render={({ field }) => (
              <ChoicePills
                label="Kind of date"
                value={field.value}
                onChange={field.onChange}
                choices={[
                  { value: 'anniversary', label: 'Anniversary' },
                  { value: 'custom', label: 'Other date' },
                ]}
              />
            )}
          />
          {kind === 'custom' ? (
            <Controller
              control={control}
              name="label"
              render={({ field }) => (
                <TextField
                  label="Name of the date"
                  value={field.value ?? ''}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.label?.message}
                  placeholder="e.g. Name day, Moved to Kathmandu"
                />
              )}
            />
          ) : null}
        </Section>

        <Section title="When">
          <Controller
            control={control}
            name="date"
            render={({ field }) => (
              <AnnualDateField
                label="Date"
                value={{ ...field.value, year: field.value.year ?? null }}
                onChange={field.onChange}
                error={errors.date?.message ?? errors.date?.root?.message}
              />
            )}
          />
        </Section>

        <Section title="Reminder">
          <DateReminderField
            value={{
              alert_style: alertStyle ?? 'notification',
              remind_time: remindTime ?? DEFAULT_REMIND_TIME,
            }}
            onChange={(r) => {
              setValue('alert_style', r.alert_style);
              setValue('remind_time', r.remind_time);
            }}
          />
        </Section>

        <Button
          title={existing ? 'Save changes' : 'Add date'}
          size="lg"
          loading={isSubmitting}
          onPress={() =>
            handleSubmit(async (data) => {
              await save.mutateAsync(data);
              router.back();
            })()
          }
        />
        {existing ? (
          <Button title="Delete date" variant="destructive" onPress={confirmDelete} />
        ) : null}
      </View>
    </Screen>
  );
}
