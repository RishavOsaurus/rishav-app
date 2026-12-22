import { zodResolver } from '@hookform/resolvers/zod';
import type { ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { ChoicePills } from '@/components/choice-pills';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';

import { taskInputSchema, type TaskData, type TaskInput } from '../domain/schema';
import { PRIORITY_SHORT, type Priority } from '../domain/types';
import { useProjects } from '../hooks/use-plan';
import { RepeatField } from './repeat-field';
import { WhenField } from './when-field';

type TaskFormProps = {
  defaults: TaskInput;
  submitLabel: string;
  onSubmit: (data: TaskData) => Promise<unknown>;
  /** Extra sections between the fields and the save button. */
  children?: ReactNode;
  /** The Reminders section; it gets the form's current due date and time. */
  renderReminders?: (due: { due_date: string | null; due_time: string | null }) => ReactNode;
};

const PRIORITIES: Priority[] = [0, 1, 2, 3];

/** Every editable field of a task. Used by "New task" and the task screen. */
export function TaskForm({
  defaults,
  submitLabel,
  onSubmit,
  children,
  renderReminders,
}: TaskFormProps) {
  const { data: projects = [] } = useProjects();
  const focusRef = useFocusAfterOpen(defaults.title === '');
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TaskInput, unknown, TaskData>({
    resolver: zodResolver(taskInputSchema),
    defaultValues: defaults,
  });

  const dueDate = useWatch({ control, name: 'due_date' }) ?? null;
  const dueTime = useWatch({ control, name: 'due_time' }) ?? null;

  return (
    <View className="gap-2xl">
      <Controller
        control={control}
        name="title"
        render={({ field }) => (
          <TextField
            label="Title"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.title?.message}
            placeholder="What needs doing?"
            ref={focusRef}
            returnKeyType="done"
          />
        )}
      />

      <Section title="When">
        <Controller
          control={control}
          name="due_time"
          render={({ field: time }) => (
            <WhenField
              date={dueDate}
              time={time.value ?? null}
              onChange={(date, nextTime) => {
                setValue('due_date', date, { shouldDirty: true });
                time.onChange(nextTime);
                if (date === null) setValue('recurrence', null, { shouldDirty: true });
              }}
            />
          )}
        />
        <FieldError message={errors.due_date?.message ?? errors.due_time?.message} />
      </Section>

      {dueDate ? (
        <Section title="Repeat">
          <Controller
            control={control}
            name="recurrence"
            render={({ field }) => (
              <RepeatField rule={field.value ?? null} dueDate={dueDate} onChange={field.onChange} />
            )}
          />
          <FieldError message={errors.recurrence?.message} />
        </Section>
      ) : null}

      {renderReminders ? (
        <Section title="Reminders">
          {renderReminders({ due_date: dueDate, due_time: dueTime })}
        </Section>
      ) : null}

      <Section title="Priority">
        <Controller
          control={control}
          name="priority"
          render={({ field }) => (
            <ChoicePills
              label="Priority"
              value={field.value ?? 0}
              onChange={field.onChange}
              choices={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_SHORT[p] }))}
            />
          )}
        />
      </Section>

      {projects.length > 0 ? (
        <Section title="Project">
          <Controller
            control={control}
            name="project_id"
            render={({ field }) => (
              <ChoicePills
                label="Project"
                scroll
                value={field.value ?? ''}
                onChange={(id) => field.onChange(id === '' ? null : id)}
                choices={[
                  { value: '', label: 'None' },
                  ...projects.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
            )}
          />
        </Section>
      ) : null}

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
            placeholder="Anything worth remembering"
            multiline
            className="min-h-[96px]"
            textAlignVertical="top"
          />
        )}
      />

      {children}

      <Button
        title={submitLabel}
        size="lg"
        loading={isSubmitting}
        onPress={() => handleSubmit(onSubmit)()}
      />
    </View>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-md">
      <ThemedText variant="subhead" weight="semibold" tone="muted" accessibilityRole="header">
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <ThemedText variant="footnote" tone="danger" accessibilityLiveRegion="polite">
      {message}
    </ThemedText>
  );
}
