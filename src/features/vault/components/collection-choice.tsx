import { router } from 'expo-router';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { FormChoice } from '@/components/form/fields';

import type { CollectionKind } from '../domain/types';
import { useCollections } from '../hooks/use-vault';
import { collectionHref } from '../routes';

export function CollectionChoice<T extends FieldValues>({
  control,
  name,
  kind,
}: {
  control: Control<T, unknown, any>;
  name: FieldPath<T>;
  kind: CollectionKind;
}) {
  const { data: collections = [] } = useCollections(kind);
  return (
    <View className="gap-sm">
      {collections.length > 0 ? (
        <FormChoice
          control={control}
          name={name}
          label="Collection"
          none="None"
          choices={collections.map((c) => ({ value: c.id, label: c.name }))}
        />
      ) : null}
      <Button
        title="New collection"
        variant="ghost"
        onPress={() => router.push(collectionHref(kind))}
      />
    </View>
  );
}
