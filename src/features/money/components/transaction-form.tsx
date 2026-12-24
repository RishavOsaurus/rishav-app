import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { ChoicePills } from '@/components/choice-pills';
import { DateField } from '@/components/date-field';
import { FormText } from '@/components/form/fields';
import { TextField } from '@/components/text-field';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { Section } from '@/features/plan/components/task-form';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import type { AccountItem } from '../data/accounts-repo';
import {
  directionOf,
  transactionInputSchema,
  type TransactionData,
  type TransactionInput,
} from '../domain/schema';
import { ENTRY_TYPES, TYPE_LABELS, type EntryType } from '../domain/types';
import { CategoryPicker } from './category-picker';
import { FieldError } from './field-error';
import { SplitFields } from './split-fields';

type TransactionFormProps = {
  defaults: TransactionInput;
  /** The accounts to choose from. */
  accounts: readonly AccountItem[];
  recent: readonly string[];
  submitLabel: string;
  onSubmit: (data: TransactionData) => Promise<unknown>;
};

const FROM: Record<EntryType, string> = {
  expense: 'Paid from',
  income: 'Received in',
  transfer: 'From',
  refund: 'Returned to',
};

/** An expense, income, transfer or refund: the amount first, then as little as possible. */
export function TransactionForm({
  defaults,
  accounts,
  recent,
  submitLabel,
  onSubmit,
}: TransactionFormProps) {
  const today = useToday();
  const cal = useCalendar();
  const schema = useMemo(() => transactionInputSchema(today), [today]);
  const focusRef = useFocusAfterOpen(defaults.amount === '');
  const {
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<TransactionInput, unknown, TransactionData>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });
  const type = useWatch({ control, name: 'type' });
  const accountId = useWatch({ control, name: 'account_id' });
  const category = useWatch({ control, name: 'category' });
  const split = (useWatch({ control, name: 'splits' }) ?? []).length > 0 && type === 'expense';
  const direction = directionOf(type);
  const choices = accounts.map((a) => ({ value: a.id, label: a.name }));

  const changeType = (next: EntryType) => {
    // An income category makes no sense on an expense, and the other way round.
    if (directionOf(next) !== direction) setValue('category', null);
    setValue('type', next);
    clearErrors();
  };
  const save = handleSubmit(async (data) => {
    try {
      await onSubmit(data);
    } catch {
      setError('root', { message: 'That wasn’t saved. Try again.' });
    }
  });

  return (
    <View className="gap-2xl">
      <ChoicePills
        label="Type"
        value={type}
        onChange={changeType}
        choices={ENTRY_TYPES.map((t) => ({ value: t, label: TYPE_LABELS[t] }))}
      />

      <Controller
        control={control}
        name="amount"
        render={({ field }) => (
          <TextField
            label="Amount (NPR)"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.amount?.message}
            placeholder="0"
            keyboardType="decimal-pad"
            ref={focusRef}
          />
        )}
      />

      {split ? (
        <Section title="Split over categories">
          <SplitFields
            control={control}
            recent={recent}
            error={errors.splits?.message ?? errors.splits?.root?.message}
          />
        </Section>
      ) : direction ? (
        <Section title="Category">
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <CategoryPicker
                // Starts open again when the kind of category changes.
                key={direction}
                direction={direction}
                value={field.value ?? null}
                onChange={(id) => {
                  field.onChange(id);
                  clearErrors('category');
                }}
                recent={recent}
                error={errors.category?.message}
              />
            )}
          />
        </Section>
      ) : null}

      {type === 'expense' && !split ? (
        <Button
          title="Split over categories"
          variant="ghost"
          onPress={() =>
            setValue('splits', [
              { category: category ?? null, amount: '' },
              { category: null, amount: '' },
            ])
          }
        />
      ) : null}

      <Section title={FROM[type]}>
        <Controller
          control={control}
          name="account_id"
          render={({ field }) => (
            <ChoicePills
              label={FROM[type]}
              value={field.value}
              onChange={field.onChange}
              choices={choices}
            />
          )}
        />
        <FieldError message={errors.account_id?.message} />
      </Section>

      {type === 'transfer' ? (
        <Section title="To">
          <Controller
            control={control}
            name="to_account_id"
            render={({ field }) => (
              <ChoicePills
                label="To"
                value={field.value ?? ''}
                onChange={field.onChange}
                choices={choices.filter((c) => c.value !== accountId)}
              />
            )}
          />
          <FieldError message={errors.to_account_id?.message} />
        </Section>
      ) : null}

      <Controller
        control={control}
        name="day"
        render={({ field }) => (
          <View>
            <DateField
              label="Day"
              value={field.value}
              display={relativeDayLabel(field.value, today, cal)}
              isDisabled={(d) => d > today}
              onChange={field.onChange}
            />
            <FieldError message={errors.day?.message} />
          </View>
        )}
      />

      {type === 'transfer' ? null : (
        <Controller
          control={control}
          name="party"
          render={({ field }) => (
            <TextField
              label={type === 'expense' ? 'Paid to (optional)' : 'From (optional)'}
              value={field.value ?? ''}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={errors.party?.message}
              placeholder={type === 'income' ? 'e.g. Employer' : 'e.g. Bhatbhateni'}
              autoCapitalize="words"
            />
          )}
        />
      )}

      <Controller
        control={control}
        name="notes"
        render={({ field }) => (
          <TextField
            label="Notes (optional)"
            value={field.value ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.notes?.message}
            multiline
            textAlignVertical="top"
          />
        )}
      />

      <FormText
        control={control}
        name="tags"
        label="Tags (optional)"
        placeholder="e.g. trip, Dashain"
        hint="Put commas between them."
        autoCapitalize="none"
      />

      <FieldError message={errors.root?.message} />
      <Button title={submitLabel} size="lg" loading={isSubmitting} onPress={() => void save()} />
    </View>
  );
}
