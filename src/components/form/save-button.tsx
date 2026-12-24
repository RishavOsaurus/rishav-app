import type { FormState, FieldValues } from 'react-hook-form';

import { Button } from '@/components/button';

import { FieldError } from './fields';

/** The form's main button, with a message above it when saving failed. */
export function SaveButton<T extends FieldValues>({
  title,
  state,
  onPress,
}: {
  title: string;
  state: FormState<T>;
  onPress: () => void;
}) {
  return (
    <>
      <FieldError message={state.errors.root?.message} />
      <Button title={title} size="lg" loading={state.isSubmitting} onPress={onPress} />
    </>
  );
}
