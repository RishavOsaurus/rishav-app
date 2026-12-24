import { useState } from 'react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { matchesWords } from '@/lib/search';
import { useTheme } from '@/theme';

import { FormSection } from './fields';

type Option = { id: string; label: string };
/** The most shown at once; searching finds the rest. */
const MOST = 20;

/** Links to any number of other things (people, notes, documents), as a list of ids. */
export function FormLinks<T extends FieldValues>({
  control,
  name,
  label,
  addLabel,
  options,
}: {
  control: Control<T, unknown, any>;
  name: FieldPath<T>;
  label: string;
  /** "Add people" */
  addLabel: string;
  options: readonly Option[];
}) {
  if (options.length === 0) return null;
  return (
    <FormSection title={label}>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Links
            value={field.value ?? []}
            onChange={field.onChange}
            addLabel={addLabel}
            options={options}
          />
        )}
      />
    </FormSection>
  );
}

function Links({
  value,
  onChange,
  addLabel,
  options,
}: {
  value: readonly string[];
  onChange: (ids: string[]) => void;
  addLabel: string;
  options: readonly Option[];
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const shown = open
    ? options.filter((o) => text.trim() === '' || matchesWords([o.label], text)).slice(0, MOST)
    : options.filter((o) => value.includes(o.id));
  const toggle = (id: string) =>
    onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
  return (
    <View className="gap-md">
      {open && options.length > 8 ? (
        <TextField label="Find" value={text} onChangeText={setText} autoCorrect={false} />
      ) : null}
      {shown.length > 0 ? (
        <Card padded={false} className="p-xs">
          {shown.map((o) => {
            const on = value.includes(o.id);
            return (
              <Pressable
                key={o.id}
                onPress={() => toggle(o.id)}
                accessibilityRole="checkbox"
                accessibilityLabel={o.label}
                accessibilityState={{ checked: on }}
                className="min-h-[48px] flex-row items-center gap-md rounded-lg px-md py-sm active:bg-sunken"
              >
                <ThemedText className="flex-1" weight={on ? 'semibold' : undefined}>
                  {o.label}
                </ThemedText>
                {on ? <Icon name="check" color={colors.accent} size={18} /> : null}
              </Pressable>
            );
          })}
        </Card>
      ) : null}
      <Button
        title={open ? 'Done choosing' : addLabel}
        variant="outline"
        onPress={() => {
          setOpen(!open);
          setText('');
        }}
      />
    </View>
  );
}
