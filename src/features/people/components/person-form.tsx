import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { ChoicePills } from '@/components/choice-pills';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { Section } from '@/features/plan/components/task-form';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import { startingAnnualDate } from '../domain/annual';
import type { ContactFormValues } from '../domain/contact-map';
import {
  DEFAULT_REMIND_TIME,
  personInputSchema,
  type PersonData,
  type PersonInput,
} from '../domain/schema';
import { CATEGORIES, CATEGORY_LABELS } from '../domain/types';
import { AnnualDateField } from './annual-date-field';
import { DateReminderField } from './date-reminder-field';

type PersonFormProps = {
  defaults: PersonInput;
  submitLabel: string;
  onSubmit: (data: PersonData) => Promise<unknown>;
  /** When given, a "Pick from contacts" button fills the form from the phone's contacts. */
  pickContact?: () => Promise<ContactFormValues | null>;
};

/** Every editable field of a person. Other dates are added on their page. */
export function PersonForm({ defaults, submitLabel, onSubmit, pickContact }: PersonFormProps) {
  const today = useToday();
  const cal = useCalendar();
  const schema = useMemo(() => personInputSchema(today), [today]);
  const focusRef = useFocusAfterOpen(defaults.name === '' && !pickContact);
  const [picking, setPicking] = useState(false);
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PersonInput, unknown, PersonData>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  const fillFromContact = async () => {
    if (!pickContact) return;
    setPicking(true);
    try {
      const picked = await pickContact();
      if (!picked) return;
      if (picked.name) setValue('name', picked.name, { shouldValidate: true });
      if (picked.phone) setValue('phone', picked.phone);
      if (picked.email) setValue('email', picked.email);
      if (picked.birthday) setValue('birthday', picked.birthday);
    } finally {
      setPicking(false);
    }
  };

  return (
    <View className="gap-2xl">
      {pickContact ? (
        <Button
          title="Pick from contacts"
          variant="outline"
          loading={picking}
          onPress={() => void fillFromContact()}
        />
      ) : null}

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
            placeholder="e.g. Sita Rai, Mum"
            ref={focusRef}
            autoCapitalize="words"
            textContentType="name"
            returnKeyType="done"
          />
        )}
      />

      <Controller
        control={control}
        name="relationship"
        render={({ field }) => (
          <TextField
            label="Relationship (optional)"
            value={field.value ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.relationship?.message}
            placeholder="e.g. Best friend, Cousin, Manager"
          />
        )}
      />

      <Section title="Group">
        <Controller
          control={control}
          name="category"
          render={({ field }) => (
            <ChoicePills
              label="Group"
              value={field.value ?? 'other'}
              onChange={field.onChange}
              choices={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
            />
          )}
        />
      </Section>

      <Section title="Birthday">
        <Controller
          control={control}
          name="birthday"
          render={({ field }) =>
            field.value ? (
              <View className="gap-sm">
                <AnnualDateField
                  label="Date"
                  value={{ ...field.value, year: field.value.year ?? null }}
                  onChange={field.onChange}
                  error={errors.birthday?.message ?? errors.birthday?.root?.message}
                />
                <Controller
                  control={control}
                  name="birthday_reminder"
                  render={({ field: reminder }) => (
                    <DateReminderField
                      value={{
                        alert_style: reminder.value?.alert_style ?? 'notification',
                        remind_time: reminder.value?.remind_time ?? DEFAULT_REMIND_TIME,
                      }}
                      onChange={reminder.onChange}
                    />
                  )}
                />
                <Button
                  title="Remove birthday"
                  variant="ghost"
                  onPress={() => field.onChange(null)}
                />
              </View>
            ) : (
              <Button
                title="Add birthday"
                variant="secondary"
                onPress={() => field.onChange(startingAnnualDate(cal, today))}
              />
            )
          }
        />
      </Section>

      <Section title="Contact (optional)">
        <Controller
          control={control}
          name="phone"
          render={({ field }) => (
            <TextField
              label="Phone"
              value={field.value ?? ''}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.phone?.message}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              placeholder="+977 98…"
            />
          )}
        />
        <Controller
          control={control}
          name="email"
          render={({ field }) => (
            <TextField
              label="Email"
              value={field.value ?? ''}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.email?.message}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoCapitalize="none"
              autoCorrect={false}
            />
          )}
        />
      </Section>

      <Controller
        control={control}
        name="notes"
        render={({ field }) => (
          <TextField
            label="Notes"
            value={field.value ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.notes?.message}
            placeholder="Things to remember: gift ideas, kids' names, what they like"
            multiline
            className="min-h-[96px]"
            textAlignVertical="top"
          />
        )}
      />

      {errors.root?.message ? (
        <ThemedText variant="footnote" tone="danger">
          {errors.root.message}
        </ThemedText>
      ) : null}

      <Button
        title={submitLabel}
        size="lg"
        loading={isSubmitting}
        onPress={() => handleSubmit(onSubmit)()}
      />
    </View>
  );
}
