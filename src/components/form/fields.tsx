import type { ReactNode } from 'react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { Switch, View } from 'react-native';

import { AlertStyleField } from '@/components/alert-style-field';
import { ChoicePills, type Choice } from '@/components/choice-pills';
import { DateField } from '@/components/date-field';
import { DateTimeField } from '@/components/date-time-field';
import { TextField, type TextFieldProps } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { OptionalDateField } from '@/features/plan/components/optional-date-field';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { useCalendar } from '@/lib/calendar/preference';
import type { AlertStyle } from '@/lib/notifications/alert-style';
import { localDateTimeToIso, todayLocal } from '@/lib/time';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

/*
 * Fields for React Hook Form: each reads its value and its error from the
 * form, so a form is a list of fields. The third type of Control is what the
 * form's schema turns the values into, which a field doesn't care about.
 */

type FormControl<T extends FieldValues> = Control<T, unknown, any>;
type Bound<T extends FieldValues> = { control: FormControl<T>; name: FieldPath<T> };

/** The message under a choice that isn't a text field. */
export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <ThemedText variant="footnote" tone="danger" accessibilityLiveRegion="polite">
      {message}
    </ThemedText>
  );
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-md">
      <ThemedText variant="subhead" weight="semibold" tone="muted" accessibilityRole="header">
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

export function FormText<T extends FieldValues>({
  control,
  name,
  ...props
}: Bound<T> & Omit<TextFieldProps, 'value' | 'onChangeText' | 'onBlur' | 'error'>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          {...props}
          {...(props.multiline ? { textAlignVertical: 'top' as const } : {})}
          value={field.value ?? ''}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

/** Rupees and paisa, typed. */
export function FormAmount<T extends FieldValues>(
  props: Bound<T> & Omit<TextFieldProps, 'value' | 'onChangeText' | 'onBlur' | 'error'>,
) {
  return <FormText placeholder="0" keyboardType="decimal-pad" {...props} />;
}

type FormChoiceProps<T extends FieldValues> = Bound<T> & {
  label: string;
  choices: readonly Choice<string>[];
  /** Adds a first choice that means "none". */
  none?: string;
};

/** One of a few; with `none`, the first choice clears it. */
export function FormChoice<T extends FieldValues>({
  control,
  name,
  label,
  choices,
  none,
}: FormChoiceProps<T>) {
  return (
    <FormSection title={label}>
      <Controller
        control={control}
        name={name}
        render={({ field, fieldState }) => (
          <>
            <ChoicePills
              label={label}
              value={field.value ?? ''}
              onChange={(v) => field.onChange(v === '' ? null : v)}
              choices={none === undefined ? choices : [{ value: '', label: none }, ...choices]}
            />
            <FieldError message={fieldState.error?.message} />
          </>
        )}
      />
    </FormSection>
  );
}

/** A day that must be set. `past` keeps out days that haven't happened. */
export function FormDay<T extends FieldValues>({
  control,
  name,
  label,
  past = false,
}: Bound<T> & { label: string; past?: boolean }) {
  const today = useToday();
  const cal = useCalendar();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <View>
          <DateField
            label={label}
            value={field.value}
            display={relativeDayLabel(field.value, today, cal)}
            isDisabled={past ? (d) => d > today : undefined}
            onChange={field.onChange}
          />
          <FieldError message={fieldState.error?.message} />
        </View>
      )}
    />
  );
}

export function FormOptionalDay<T extends FieldValues>({
  control,
  name,
  label,
}: Bound<T> & { label: string }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <View>
          <OptionalDateField label={label} value={field.value ?? null} onChange={field.onChange} />
          <FieldError message={fieldState.error?.message} />
        </View>
      )}
    />
  );
}

export function FormSwitch<T extends FieldValues>({
  control,
  name,
  label,
  hint,
}: Bound<T> & { label: string; hint?: string }) {
  const { colors } = useTheme();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <View className="min-h-[44px] flex-row items-center justify-between gap-md px-xs">
          <View className="flex-1">
            <ThemedText>{label}</ThemedText>
            {hint ? (
              <ThemedText variant="footnote" tone="muted">
                {hint}
              </ThemedText>
            ) : null}
          </View>
          <Switch
            accessibilityLabel={label}
            value={!!field.value}
            onValueChange={field.onChange}
            trackColor={{ true: colors.accent, false: colors.sunken }}
            thumbColor={colors.raised}
          />
        </View>
      )}
    />
  );
}

export type RemindValues = {
  remind?: boolean;
  remind_before?: number;
  alert_style?: AlertStyle;
  remind_time?: string;
};

const pad = (n: number) => String(n).padStart(2, '0');
const aheadLabel = (days: number) =>
  days === 0 ? 'Only on the day' : days === 1 ? '1 day before' : `${days} days before`;

/** How something due reminds: on or off, how long ahead, how and at what time. */
export function RemindFields({
  value,
  onChange,
  ahead,
}: {
  value: Required<RemindValues>;
  onChange: (value: RemindValues) => void;
  /** The choices for "how many days before". */
  ahead: readonly number[];
}) {
  const { colors } = useTheme();
  const set = (patch: RemindValues) => onChange({ ...value, ...patch });
  return (
    <FormSection title="Reminder">
      <View className="min-h-[44px] flex-row items-center justify-between gap-md px-xs">
        <ThemedText>Remind me</ThemedText>
        <Switch
          accessibilityLabel="Remind me"
          value={value.remind}
          onValueChange={(remind) => set({ remind })}
          trackColor={{ true: colors.accent, false: colors.sunken }}
          thumbColor={colors.raised}
        />
      </View>
      {value.remind ? (
        <>
          <ChoicePills
            label="How long before"
            value={value.remind_before}
            onChange={(remind_before) => set({ remind_before })}
            choices={[...new Set([...ahead, value.remind_before])]
              .sort((a, b) => a - b)
              .map((days) => ({ value: days, label: aheadLabel(days) }))}
          />
          <AlertStyleField
            label="How to remind"
            value={value.alert_style}
            onChange={(alert_style) => set({ alert_style })}
          />
          <DateTimeField
            label="Remind at"
            mode="time"
            value={new Date(localDateTimeToIso(todayLocal(), value.remind_time))}
            display={value.remind_time}
            onChange={(d) => set({ remind_time: `${pad(d.getHours())}:${pad(d.getMinutes())}` })}
          />
        </>
      ) : null}
    </FormSection>
  );
}
