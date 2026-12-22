import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { ChoicePills } from '@/components/choice-pills';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { OptionalDateField } from '@/features/plan/components/optional-date-field';
import { Section } from '@/features/plan/components/task-form';

import { goalInputSchema, type GoalData, type GoalInput } from '../domain/schema';
import { TIMEFRAME_LABELS, type GoalTimeframe } from '../domain/types';

const TIMEFRAMES: GoalTimeframe[] = ['month', 'year', 'long'];

type GoalFormProps = {
  defaults: GoalInput;
  submitLabel: string;
  onSubmit: (data: GoalData) => Promise<unknown>;
};

/** Every editable field of a goal. Steps are added on the goal's page. */
export function GoalForm({ defaults, submitLabel, onSubmit }: GoalFormProps) {
  const focusRef = useFocusAfterOpen(defaults.title === '');
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<GoalInput, unknown, GoalData>({
    resolver: zodResolver(goalInputSchema),
    defaultValues: defaults,
  });

  return (
    <View className="gap-2xl">
      <Controller
        control={control}
        name="title"
        render={({ field }) => (
          <TextField
            label="Goal"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.title?.message}
            placeholder="e.g. Read 12 books, Learn to drive"
            ref={focusRef}
            returnKeyType="done"
          />
        )}
      />

      <Section title="For">
        <Controller
          control={control}
          name="timeframe"
          render={({ field }) => (
            <ChoicePills
              label="Timeframe"
              value={field.value ?? 'month'}
              onChange={field.onChange}
              choices={TIMEFRAMES.map((t) => ({ value: t, label: TIMEFRAME_LABELS[t] }))}
            />
          )}
        />
      </Section>

      <Section title="Number to reach (optional)">
        <View className="flex-row gap-md">
          <View className="flex-1">
            <Controller
              control={control}
              name="target_count"
              render={({ field }) => (
                <TextField
                  label="Number"
                  value={
                    field.value === null || field.value === undefined || Number.isNaN(field.value)
                      ? ''
                      : String(field.value)
                  }
                  onChangeText={(t) => field.onChange(t.trim() === '' ? null : Number(t))}
                  onBlur={field.onBlur}
                  error={errors.target_count?.message}
                  keyboardType="number-pad"
                  placeholder="12"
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
                  label="Of what"
                  value={field.value ?? ''}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.unit?.message}
                  placeholder="books"
                />
              )}
            />
          </View>
        </View>
      </Section>

      <Section title="Dates">
        <Controller
          control={control}
          name="start_date"
          render={({ field }) => (
            <OptionalDateField
              label="Start date"
              value={field.value ?? null}
              onChange={field.onChange}
            />
          )}
        />
        <Controller
          control={control}
          name="target_date"
          render={({ field }) => (
            <OptionalDateField
              label="Target date"
              value={field.value ?? null}
              onChange={field.onChange}
            />
          )}
        />
        {errors.target_date?.message ? (
          <TextFieldError message={errors.target_date.message} />
        ) : null}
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
            placeholder="Why it matters"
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

function TextFieldError({ message }: { message: string }) {
  return (
    <ThemedText variant="footnote" tone="danger" accessibilityLiveRegion="polite">
      {message}
    </ThemedText>
  );
}
