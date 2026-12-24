import { useFieldArray, useWatch, type Control } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormAmount } from '@/components/form/fields';
import { ThemedText } from '@/components/themed-text';

import { formatMoney, parseAmount } from '../domain/amount';
import type { TransactionData, TransactionInput } from '../domain/schema';
import { FieldError } from './field-error';
import { FormCategory } from './form-category';

const paisa = (typed: string | undefined) => {
  const parsed = parseAmount(typed ?? '');
  return parsed.ok ? parsed.paisa : 0;
};

/** One purchase over several categories: each part's category and amount. */
export function SplitFields({
  control,
  recent,
  error,
}: {
  control: Control<TransactionInput, unknown, TransactionData>;
  recent: readonly string[];
  error?: string;
}) {
  const { fields, append, remove } = useFieldArray({ control, name: 'splits' });
  const amount = useWatch({ control, name: 'amount' });
  const splits = useWatch({ control, name: 'splits' }) ?? [];
  const left = paisa(amount) - splits.reduce((sum, s) => sum + paisa(s.amount), 0);

  return (
    <View className="gap-md">
      {fields.map((f, i) => (
        <Card key={f.id} className="gap-md">
          <FormCategory
            control={control}
            name={`splits.${i}.category`}
            direction="expense"
            recent={recent}
          />
          <FormAmount control={control} name={`splits.${i}.amount`} label={`Part ${i + 1} (NPR)`} />
          <Button
            title="Remove this part"
            variant="ghost"
            accessibilityLabel={`Remove part ${i + 1}`}
            onPress={() => remove(i)}
          />
        </Card>
      ))}
      <ThemedText tone="muted" accessibilityLiveRegion="polite">
        {left === 0
          ? 'The parts add up.'
          : left > 0
            ? `${formatMoney(left)} still to divide`
            : `${formatMoney(-left)} too much`}
      </ThemedText>
      <FieldError message={error} />
      <Button
        title="Add a part"
        variant="outline"
        onPress={() => append({ category: null, amount: '' })}
      />
    </View>
  );
}
