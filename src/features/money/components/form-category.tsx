import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

import { FormSection } from '@/components/form/fields';

import type { Direction } from '../domain/types';
import { CategoryPicker } from './category-picker';

/** The category choice as a form field. */
export function FormCategory<T extends FieldValues>({
  control,
  name,
  direction,
  recent = [],
}: {
  control: Control<T, unknown, any>;
  name: FieldPath<T>;
  direction: Direction;
  recent?: readonly string[];
}) {
  return (
    <FormSection title="Category">
      <Controller
        control={control}
        name={name}
        render={({ field, fieldState }) => (
          <CategoryPicker
            // Starts open again when the kind of category changes.
            key={direction}
            direction={direction}
            value={field.value ?? null}
            onChange={field.onChange}
            recent={recent}
            error={fieldState.error?.message}
          />
        )}
      />
    </FormSection>
  );
}
