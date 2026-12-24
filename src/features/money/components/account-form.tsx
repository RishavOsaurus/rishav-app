import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { ChoicePills } from '@/components/choice-pills';
import { TextField } from '@/components/text-field';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { Section } from '@/features/plan/components/task-form';

import { accountInputSchema, type AccountData, type AccountInput } from '../domain/schema';
import { ACCOUNT_TYPE_LABELS, ACCOUNT_TYPES } from '../domain/types';
import { FieldError } from './field-error';

type AccountFormProps = {
  defaults: AccountInput;
  submitLabel: string;
  onSubmit: (data: AccountData) => Promise<unknown>;
};

export function AccountForm({ defaults, submitLabel, onSubmit }: AccountFormProps) {
  const focusRef = useFocusAfterOpen(defaults.name === '');
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AccountInput, unknown, AccountData>({
    resolver: zodResolver(accountInputSchema),
    defaultValues: defaults,
  });
  const card = useWatch({ control, name: 'type' }) === 'credit_card';
  const save = handleSubmit(async (data) => {
    try {
      await onSubmit(data);
    } catch {
      setError('root', { message: 'That wasn’t saved. Try again.' });
    }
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
            placeholder="e.g. Wallet, Salary account"
            ref={focusRef}
            autoCapitalize="words"
          />
        )}
      />
      <Section title="Type">
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <ChoicePills
              label="Type"
              value={field.value ?? 'bank'}
              onChange={field.onChange}
              choices={ACCOUNT_TYPES.map((t) => ({ value: t, label: ACCOUNT_TYPE_LABELS[t] }))}
            />
          )}
        />
      </Section>
      <Controller
        control={control}
        name="opening"
        render={({ field }) => (
          <TextField
            label={card ? 'Owed at the start (NPR)' : 'Starting balance (NPR)'}
            value={field.value ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.opening?.message}
            hint={
              card
                ? 'What you owed on it before anything you add here.'
                : 'What was in it before anything you add here.'
            }
            placeholder="0"
            keyboardType="decimal-pad"
          />
        )}
      />
      <Controller
        control={control}
        name="institution"
        render={({ field }) => (
          <TextField
            label="Bank or company (optional)"
            value={field.value ?? ''}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.institution?.message}
            placeholder="e.g. Nabil Bank, eSewa"
            autoCapitalize="words"
          />
        )}
      />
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
            hint="Never put a card number, PIN or password here."
            multiline
            textAlignVertical="top"
          />
        )}
      />
      <FieldError message={errors.root?.message} />
      <Button title={submitLabel} size="lg" loading={isSubmitting} onPress={() => void save()} />
    </View>
  );
}
