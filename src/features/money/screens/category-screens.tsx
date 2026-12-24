import { zodResolver } from '@hookform/resolvers/zod';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { Alert, Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChoicePills } from '@/components/choice-pills';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { Section } from '@/features/plan/components/task-form';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { useTheme } from '@/theme';

import { FieldError } from '../components/field-error';
import { createCategory, deleteCategory, updateCategory } from '../data/categories-repo';
import { BUILT_IN, builtInName } from '../domain/categories';
import { categoryInputSchema, type CategoryData, type CategoryInput } from '../domain/schema';
import type { CategoryRow, Direction } from '../domain/types';
import { useOwnCategories } from '../hooks/use-money';
import { categoryHref } from '../routes';

/** The owner's own categories. The built-in ones are always there and can't be changed. */
export function CategoriesScreen() {
  const { colors } = useTheme();
  const own = useOwnCategories();
  return (
    <Screen>
      <ThemedText tone="muted">
        Add your own beside the built-in ones, such as Momo under Dining.
      </ThemedText>
      {(['expense', 'income'] as const).map((direction) => {
        const mine = own.active.filter((c) => c.direction === direction);
        const what = direction === 'expense' ? 'Spending' : 'Income';
        return (
          <Section key={direction} title={what}>
            {mine.length > 0 ? (
              <Card padded={false} className="p-xs">
                {mine.map((c) => {
                  const under = c.parent ? `Under ${builtInName(c.parent) ?? 'Other'}` : null;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => router.push(categoryHref(direction, c.id))}
                      accessibilityRole="button"
                      accessibilityLabel={[c.name, under].filter(Boolean).join(', ')}
                      className="min-h-[52px] flex-row items-center gap-md rounded-lg px-md py-sm active:bg-sunken"
                    >
                      <View className="flex-1">
                        <ThemedText weight="semibold">{c.name}</ThemedText>
                        {under ? (
                          <ThemedText variant="footnote" tone="muted">
                            {under}
                          </ThemedText>
                        ) : null}
                      </View>
                      <Icon name="chevronRight" color={colors['ink-faint']} size={16} />
                    </Pressable>
                  );
                })}
              </Card>
            ) : null}
            <Button
              title={`Add ${what.toLowerCase()} category`}
              variant="outline"
              onPress={() => router.push(categoryHref(direction))}
            />
          </Section>
        );
      })}
    </Screen>
  );
}

export function CategoryFormScreen() {
  const params = useLocalSearchParams<{ direction?: string; id?: string }>();
  const own = useOwnCategories();
  if (own.isPending) return <Screen>{null}</Screen>;
  const existing = params.id ? own.byId.get(params.id) : undefined;
  const direction = existing?.direction ?? (params.direction === 'income' ? 'income' : 'expense');
  return <CategoryForm existing={existing} direction={direction} />;
}

function CategoryForm({ existing, direction }: { existing?: CategoryRow; direction: Direction }) {
  const save = usePlanWrite(async (db, data: CategoryData) => {
    if (existing) await updateCategory(db, existing.id, data);
    else await createCategory(db, data);
  });
  const remove = usePlanWrite(async (db) => {
    if (existing) await deleteCategory(db, existing.id);
  });
  const focusRef = useFocusAfterOpen(!existing);
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CategoryInput, unknown, CategoryData>({
    resolver: zodResolver(categoryInputSchema),
    defaultValues: { direction, name: existing?.name ?? '', parent: existing?.parent ?? null },
  });
  const submit = handleSubmit(async (data) => {
    try {
      await save.mutateAsync(data);
      router.back();
    } catch {
      setError('root', { message: 'That wasn’t saved. Try again.' });
    }
  });
  const confirmDelete = () =>
    Alert.alert(`Delete ${existing?.name}?`, 'What you already added keeps its name.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await remove.mutateAsync(undefined);
            router.back();
          } catch {
            Alert.alert('Not deleted', 'Something went wrong. Try again.');
          }
        },
      },
    ]);

  return (
    <Screen>
      <Stack.Screen options={{ title: existing ? 'Edit category' : 'New category' }} />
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
            ref={focusRef}
            autoCapitalize="sentences"
          />
        )}
      />
      <Section title="Counts under">
        <Controller
          control={control}
          name="parent"
          render={({ field }) => (
            <ChoicePills
              label="Counts under"
              value={field.value ?? ''}
              onChange={(v) => field.onChange(v === '' ? null : v)}
              choices={[
                { value: '', label: 'On its own' },
                ...BUILT_IN[direction].flatMap((g) =>
                  g.items.map((b) => ({ value: b.key, label: b.name })),
                ),
              ]}
            />
          )}
        />
        <FieldError message={errors.parent?.message} />
      </Section>
      <FieldError message={errors.root?.message} />
      <Button
        title={existing ? 'Save changes' : 'Add category'}
        size="lg"
        loading={isSubmitting}
        onPress={() => void submit()}
      />
      {existing ? (
        <Button title="Delete category" variant="destructive" onPress={confirmDelete} />
      ) : null}
    </Screen>
  );
}
