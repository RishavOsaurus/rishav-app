import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { AlertStyleField } from '@/components/alert-style-field';
import { ChoicePills } from '@/components/choice-pills';
import { DateTimeField } from '@/components/date-time-field';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { Section } from '@/features/plan/components/task-form';
import { useNotificationAccess } from '@/features/plan/hooks/use-notification-access';

import { habitInputSchema, type HabitData, type HabitInput } from '../domain/schema';
import { ScheduleField } from './schedule-field';

const pad = (n: number) => String(n).padStart(2, '0');
const toTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fromTime = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
};

type HabitFormProps = {
  defaults: HabitInput;
  submitLabel: string;
  onSubmit: (data: HabitData) => Promise<unknown>;
};

/** Every editable field of a habit. Used by "New habit" and "Edit habit". */
export function HabitForm({ defaults, submitLabel, onSubmit }: HabitFormProps) {
  const focusRef = useFocusAfterOpen(defaults.name === '');
  const { access, requestIfNeeded } = useNotificationAccess();
  const [counted, setCounted] = useState((defaults.target ?? 1) > 1);
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<HabitInput, unknown, HabitData>({
    resolver: zodResolver(habitInputSchema),
    defaultValues: defaults,
  });
  const reminder = useWatch({ control, name: 'reminder_time' }) ?? null;

  return (
    <View className="gap-2xl">
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label="Name"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.name?.message}
            placeholder="e.g. Read, Walk, Drink water"
            ref={focusRef}
            returnKeyType="done"
          />
        )}
      />

      <Section title="How often">
        <Controller
          control={control}
          name="schedule"
          render={({ field }) => (
            <ScheduleField value={field.value ?? { kind: 'daily' }} onChange={field.onChange} />
          )}
        />
      </Section>

      <Section title="Each day">
        <ChoicePills
          label="Each day"
          value={counted ? 'count' : 'tick'}
          onChange={(kind) => {
            setCounted(kind === 'count');
            setValue('target', kind === 'count' ? 8 : 1, { shouldDirty: true });
          }}
          choices={[
            { value: 'tick', label: 'Just tick it' },
            { value: 'count', label: 'Reach a number' },
          ]}
        />
        {counted ? (
          <View className="flex-row gap-md">
            <View className="flex-1">
              <Controller
                control={control}
                name="target"
                render={({ field }) => (
                  <TextField
                    label="Number"
                    value={Number.isFinite(field.value) ? String(field.value) : ''}
                    onChangeText={(t) => field.onChange(t.trim() === '' ? Number.NaN : Number(t))}
                    onBlur={field.onBlur}
                    error={errors.target?.message}
                    keyboardType="number-pad"
                  />
                )}
              />
            </View>
            <View className="flex-[2]">
              <Controller
                control={control}
                name="unit"
                render={({ field }) => (
                  <TextField
                    label="Of what (optional)"
                    value={field.value ?? ''}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    error={errors.unit?.message}
                    placeholder="glasses, pages"
                  />
                )}
              />
            </View>
          </View>
        ) : null}
      </Section>

      <Section title="Reminder">
        <Controller
          control={control}
          name="reminder_time"
          render={({ field }) => (
            <View className="gap-md">
              <ChoicePills
                label="Reminder"
                value={field.value ? 'on' : 'off'}
                onChange={(v) => {
                  if (v === 'on' && access !== 'granted') void requestIfNeeded();
                  field.onChange(v === 'on' ? (field.value ?? '20:00') : null);
                }}
                choices={[
                  { value: 'off', label: 'No reminder' },
                  { value: 'on', label: 'Remind me' },
                ]}
              />
              {reminder ? (
                <>
                  <DateTimeField
                    label="At"
                    mode="time"
                    value={fromTime(reminder)}
                    display={reminder}
                    onChange={(d) => field.onChange(toTime(d))}
                  />
                  <Controller
                    control={control}
                    name="alert_style"
                    render={({ field: style }) => (
                      <AlertStyleField
                        label="How to remind"
                        value={style.value ?? 'notification'}
                        onChange={style.onChange}
                      />
                    )}
                  />
                  <ThemedText variant="footnote" tone="muted">
                    On the days it’s due. Skipped if you’ve already done it.
                  </ThemedText>
                </>
              ) : null}
            </View>
          )}
        />
      </Section>

      <Controller
        control={control}
        name="description"
        render={({ field }) => (
          <TextField
            label="Notes"
            value={field.value ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.description?.message}
            placeholder="Why it matters, how you'll do it"
            multiline
            className="min-h-[96px]"
            textAlignVertical="top"
          />
        )}
      />

      <Button
        title={submitLabel}
        size="lg"
        loading={isSubmitting}
        onPress={() => handleSubmit(onSubmit)()}
      />
    </View>
  );
}
