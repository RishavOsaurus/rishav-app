import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { ChoicePills } from '@/components/choice-pills';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';

import { PROJECT_STATUS_LABELS } from '../domain/project-status';
import { projectInputSchema, type ProjectData, type ProjectInput } from '../domain/schema';
import type { ProjectStatus } from '../domain/types';
import { OptionalDateField } from './optional-date-field';
import { Section } from './task-form';

type ProjectFormProps = {
  defaults: ProjectInput;
  submitLabel: string;
  onSubmit: (data: ProjectData) => Promise<unknown>;
};

const STATUSES: ProjectStatus[] = ['active', 'on_hold', 'done', 'archived'];

export function ProjectForm({ defaults, submitLabel, onSubmit }: ProjectFormProps) {
  const focusRef = useFocusAfterOpen(defaults.name === '');
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProjectInput, unknown, ProjectData>({
    resolver: zodResolver(projectInputSchema),
    defaultValues: defaults,
  });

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
            placeholder="e.g. Move flat"
            ref={focusRef}
          />
        )}
      />
      <Section title="Status">
        <Controller
          control={control}
          name="status"
          render={({ field }) => (
            <ChoicePills
              label="Status"
              value={field.value ?? 'active'}
              onChange={field.onChange}
              choices={STATUSES.map((s) => ({ value: s, label: PROJECT_STATUS_LABELS[s] }))}
            />
          )}
        />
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
          <ThemedText variant="footnote" tone="danger" accessibilityLiveRegion="polite">
            {errors.target_date.message}
          </ThemedText>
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
            placeholder="What's it for, what does done look like?"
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
