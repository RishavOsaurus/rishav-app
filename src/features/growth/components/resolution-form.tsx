import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { ChoicePills } from '@/components/choice-pills';
import { Icon } from '@/components/icon';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { Section } from '@/features/plan/components/task-form';
import { useTheme } from '@/theme';

import { resolutionInputSchema, type ResolutionData, type ResolutionInput } from '../domain/schema';
import { useGoals, useHabitsOverview } from '../hooks/use-growth';

type ResolutionFormProps = {
  defaults: ResolutionInput;
  /** Years offered: usually this year and next. */
  years: number[];
  submitLabel: string;
  onSubmit: (data: ResolutionData) => Promise<unknown>;
};

/** A resolution: its year, words, and optionally a goal and habits that show its progress. */
export function ResolutionForm({ defaults, years, submitLabel, onSubmit }: ResolutionFormProps) {
  const { colors } = useTheme();
  const focusRef = useFocusAfterOpen(defaults.title === '');
  const { data: goals = [] } = useGoals('active');
  const { data: overview } = useHabitsOverview();
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResolutionInput, unknown, ResolutionData>({
    resolver: zodResolver(resolutionInputSchema),
    defaultValues: defaults,
  });
  const linked = new Set(defaults.habit_ids ?? []);
  const habits = (overview?.habits ?? []).filter((h) => h.archived_at === null || linked.has(h.id));

  return (
    <View className="gap-2xl">
      <Controller
        control={control}
        name="title"
        render={({ field }) => (
          <TextField
            label="Resolution"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.title?.message}
            placeholder="e.g. Get fit, Read more"
            ref={focusRef}
            returnKeyType="done"
          />
        )}
      />

      <Section title="Year">
        <Controller
          control={control}
          name="year"
          render={({ field }) => (
            <ChoicePills
              label="Year"
              value={field.value}
              onChange={field.onChange}
              choices={years.map((y) => ({ value: y, label: String(y) }))}
            />
          )}
        />
      </Section>

      <Section title="Linked goal (optional)">
        <Controller
          control={control}
          name="goal_id"
          render={({ field }) => (
            <ChoicePills
              label="Linked goal"
              scroll
              value={field.value ?? ''}
              onChange={(id) => field.onChange(id === '' ? null : id)}
              choices={[
                { value: '', label: 'None' },
                ...goals.map((g) => ({ value: g.id, label: g.title })),
              ]}
            />
          )}
        />
      </Section>

      <Section title="Linked habits (optional)">
        {habits.length === 0 ? (
          <ThemedText tone="muted">Add habits in the Habits view to link them here.</ThemedText>
        ) : (
          <Controller
            control={control}
            name="habit_ids"
            render={({ field }) => {
              const chosen = new Set(field.value ?? []);
              return (
                <View className="gap-xs">
                  {habits.map((h) => {
                    const on = chosen.has(h.id);
                    return (
                      <Pressable
                        key={h.id}
                        onPress={() =>
                          field.onChange(
                            on ? [...chosen].filter((id) => id !== h.id) : [...chosen, h.id],
                          )
                        }
                        accessibilityRole="checkbox"
                        accessibilityLabel={h.name}
                        accessibilityState={{ checked: on }}
                        className="min-h-[44px] flex-row items-center gap-md"
                      >
                        <View
                          className={`h-[22px] w-[22px] items-center justify-center rounded-sm border-2 ${
                            on ? 'border-accent bg-accent' : 'border-border-strong'
                          }`}
                        >
                          {on ? <Icon name="check" size={12} color={colors['on-accent']} /> : null}
                        </View>
                        <ThemedText className="flex-1">{h.name}</ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              );
            }}
          />
        )}
        <ThemedText variant="footnote" tone="muted">
          Progress comes from the goal and how consistently you keep these habits this year.
        </ThemedText>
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
            placeholder="What keeping it would look like"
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
