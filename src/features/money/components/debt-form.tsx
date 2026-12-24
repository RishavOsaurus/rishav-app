import { useMemo } from 'react';
import { useWatch } from 'react-hook-form';
import { View } from 'react-native';

import {
  FormAmount,
  FormChoice,
  FormDay,
  FormOptionalDay,
  FormText,
  RemindFields,
} from '@/components/form/fields';
import { SaveButton } from '@/components/form/save-button';
import { useAppForm } from '@/components/form/use-app-form';
import { useToday } from '@/lib/use-today';

import { debtInputSchema, type DebtData, type DebtInput } from '../domain/planning-schema';

type Choices = readonly { value: string; label: string }[];
type DebtFormProps = {
  defaults: DebtInput;
  accounts: Choices;
  people: Choices;
  submitLabel: string;
  onSubmit: (data: DebtData) => Promise<unknown>;
};

export function DebtForm({ defaults, accounts, people, submitLabel, onSubmit }: DebtFormProps) {
  const today = useToday();
  const schema = useMemo(() => debtInputSchema(today), [today]);
  const form = useAppForm(schema, defaults, onSubmit);
  const { control, setValue, formState } = form;
  const v = useWatch({ control }) as DebtInput;
  const owe = v.direction === 'owe';

  return (
    <View className="gap-2xl">
      <FormChoice
        control={control}
        name="direction"
        label="Which way"
        choices={[
          { value: 'owe', label: 'I owe' },
          { value: 'lent', label: 'I lent' },
        ]}
      />
      <FormText
        control={control}
        name="party"
        label={owe ? 'Who you owe' : 'Who owes you'}
        placeholder="A person, bank or shop"
        autoCapitalize="words"
      />
      {people.length > 0 ? (
        <FormChoice
          control={control}
          name="person_id"
          label="Link to someone in People (optional)"
          none="No one"
          choices={people}
        />
      ) : null}
      <FormAmount
        control={control}
        name="amount"
        label={owe ? 'Amount borrowed (NPR)' : 'Amount lent (NPR)'}
      />
      <FormChoice
        control={control}
        name="account_id"
        label={owe ? 'The money went into' : 'The money came out of'}
        none="None of my accounts"
        choices={accounts}
      />
      <FormDay control={control} name="day" label="Started" past />
      <FormOptionalDay control={control} name="due_day" label="Due day" />
      {v.due_day ? (
        <RemindFields
          value={{
            remind: v.remind ?? true,
            remind_before: v.remind_before ?? 1,
            alert_style: v.alert_style ?? 'notification',
            remind_time: v.remind_time ?? '09:00',
          }}
          ahead={[0, 1, 7, 30]}
          onChange={(r) => {
            setValue('remind', r.remind);
            setValue('remind_before', r.remind_before);
            setValue('alert_style', r.alert_style);
            setValue('remind_time', r.remind_time);
          }}
        />
      ) : null}
      <FormText
        control={control}
        name="interest"
        label="Interest a year, in % (optional)"
        hint="Just a note. Add interest when it’s paid."
        keyboardType="decimal-pad"
      />
      <FormText control={control} name="notes" label="Notes (optional)" multiline />
      <SaveButton title={submitLabel} state={formState} onPress={form.save} />
    </View>
  );
}
