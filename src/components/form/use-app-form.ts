import { zodResolver } from '@hookform/resolvers/zod';
import { usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { useForm, type DefaultValues, type FieldValues } from 'react-hook-form';
import { Alert } from 'react-native';
import type { z } from 'zod';

import { OwnerError } from '@/lib/confirm';

/**
 * A form checked by a Zod schema. `save` runs only with valid values; if
 * saving fails the form stays open and says so, so nothing typed is lost.
 * With `guard`, leaving with unsaved changes asks first (for longer writing).
 */
export function useAppForm<In extends FieldValues, Out extends FieldValues>(
  schema: z.ZodType<Out, In>,
  defaultValues: DefaultValues<In>,
  onSave: (data: Out) => Promise<unknown>,
  { guard = false }: { guard?: boolean } = {},
) {
  const form = useForm<In, unknown, Out>({ resolver: zodResolver(schema), defaultValues });
  /** Off while saving and once the owner chose to leave. */
  const [released, setReleased] = useState(false);
  const stopGuarding = usePreventRemove(guard && form.formState.isDirty && !released, (blocked) =>
    Alert.alert('Leave without saving?', 'What you wrote here will be lost.', [
      { text: 'Keep writing', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () => {
          setReleased(true);
          blocked.repeat();
        },
      },
    ]),
  );
  const submit = async (data: Out) => {
    setReleased(true);
    stopGuarding();
    try {
      await onSave(data);
    } catch (error) {
      setReleased(false);
      const message = error instanceof OwnerError ? error.message : 'That wasn’t saved. Try again.';
      form.setError('root', { message });
    }
  };
  return { ...form, save: () => void form.handleSubmit(submit)() };
}
