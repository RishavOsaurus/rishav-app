import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';

import { correctBalance, type AccountItem } from '../data/accounts-repo';
import { correctionSchema, signedBalance } from '../domain/schema';

/** For when the app's balance and the real one differ. */
export function CorrectBalance({ account }: { account: AccountItem }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string>();
  const save = usePlanWrite((db, actual: number) => correctBalance(db, account.id, actual));
  const card = account.type === 'credit_card';

  const close = () => {
    setOpen(false);
    setTyped('');
    setError(undefined);
  };
  const submit = async () => {
    if (typed.trim() === '') return setError('Enter an amount. Type 0 if it’s empty.');
    const parsed = correctionSchema.safeParse({ actual: typed });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    try {
      await save.mutateAsync(signedBalance(account.type, parsed.data.actual));
      close();
    } catch {
      setError('That wasn’t saved. Try again.');
    }
  };

  if (!open) {
    return <Button title="Correct the balance" variant="ghost" onPress={() => setOpen(true)} />;
  }
  return (
    <Card className="gap-md">
      <TextField
        label={card ? 'What do you really owe? (NPR)' : 'What’s really in it? (NPR)'}
        value={typed}
        onChangeText={setTyped}
        error={error}
        keyboardType="decimal-pad"
      />
      <ThemedText variant="footnote" tone="muted">
        The difference is noted as a correction. It doesn’t count as income or spending.
      </ThemedText>
      <View className="flex-row gap-sm">
        <Button title="Cancel" variant="outline" className="flex-1" onPress={close} />
        <Button
          title="Correct"
          className="flex-1"
          loading={save.isPending}
          onPress={() => void submit()}
        />
      </View>
    </Card>
  );
}
