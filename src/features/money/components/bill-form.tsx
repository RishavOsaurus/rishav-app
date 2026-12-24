import { Controller, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { ChoicePills } from '@/components/choice-pills';
import {
  FieldError,
  FormAmount,
  FormChoice,
  FormDay,
  FormOptionalDay,
  FormSection,
  FormText,
  RemindFields,
} from '@/components/form/fields';
import { SaveButton } from '@/components/form/save-button';
import { useAppForm } from '@/components/form/use-app-form';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { RepeatField } from '@/features/plan/components/repeat-field';

import { billInputSchema, type BillData, type BillInput } from '../domain/planning-schema';
import { FormCategory } from './form-category';

type BillFormProps = {
  defaults: BillInput;
  accounts: readonly { value: string; label: string }[];
  submitLabel: string;
  onSubmit: (data: BillData) => Promise<unknown>;
};

export function BillForm({ defaults, accounts, submitLabel, onSubmit }: BillFormProps) {
  const form = useAppForm(billInputSchema, defaults, onSubmit);
  const { control, setValue, formState } = form;
  const focusRef = useFocusAfterOpen(defaults.name === '');
  const v = useWatch({ control }) as BillInput;

  return (
    <View className="gap-2xl">
      <FormText
        control={control}
        name="name"
        label="Name"
        placeholder="e.g. Rent, Internet, Netflix, Salary"
        ref={focusRef}
        autoCapitalize="sentences"
      />
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <FormTypePills
            value={field.value}
            onChange={(type) => {
              if ((type === 'income') !== (field.value === 'income')) setValue('category', null);
              field.onChange(type);
            }}
          />
        )}
      />
      <FormAmount control={control} name="amount" label="Amount (NPR)" />
      {v.type === 'transfer' ? null : (
        <FormCategory control={control} name="category" direction={v.type} />
      )}
      <FormChoice
        control={control}
        name="account_id"
        label={v.type === 'income' ? 'Received in' : v.type === 'transfer' ? 'From' : 'Paid from'}
        choices={accounts}
      />
      {v.type === 'transfer' ? (
        <FormChoice
          control={control}
          name="to_account_id"
          label="To"
          choices={accounts.filter((a) => a.value !== v.account_id)}
        />
      ) : null}
      <FormDay control={control} name="next_due" label="Next due" />
      <FormSection title="Repeats">
        <Controller
          control={control}
          name="recurrence"
          render={({ field, fieldState }) => (
            <>
              <RepeatField
                rule={field.value}
                dueDate={v.next_due}
                // A bill always repeats, so "Never" isn't offered.
                required
                onChange={(rule) => rule && field.onChange(rule)}
              />
              <FieldError message={fieldState.error?.message} />
            </>
          )}
        />
      </FormSection>
      <FormOptionalDay control={control} name="end_day" label="Last day" />
      <RemindFields
        value={{
          remind: v.remind ?? true,
          remind_before: v.remind_before ?? 1,
          alert_style: v.alert_style ?? 'notification',
          remind_time: v.remind_time ?? '09:00',
        }}
        ahead={[0, 1, 3, 7]}
        onChange={(r) => {
          setValue('remind', r.remind);
          setValue('remind_before', r.remind_before);
          setValue('alert_style', r.alert_style);
          setValue('remind_time', r.remind_time);
        }}
      />
      <FormText control={control} name="notes" label="Notes (optional)" multiline />
      <SaveButton title={submitLabel} state={formState} onPress={form.save} />
    </View>
  );
}

const TYPES = [
  { value: 'expense', label: 'Money out' },
  { value: 'income', label: 'Money in' },
  { value: 'transfer', label: 'Transfer' },
] as const;

function FormTypePills({
  value,
  onChange,
}: {
  value: BillInput['type'];
  onChange: (type: BillInput['type']) => void;
}) {
  return <ChoicePills label="Type" value={value} onChange={onChange} choices={TYPES} />;
}
