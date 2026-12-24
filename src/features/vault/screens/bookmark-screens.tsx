import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';

import { Button } from '@/components/button';
import { FormSection, FormText } from '@/components/form/fields';
import { SaveButton } from '@/components/form/save-button';
import { useAppForm } from '@/components/form/use-app-form';
import { Gone } from '@/components/gone';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { formatDate } from '@/lib/calendar/format';
import { useCalendar } from '@/lib/calendar/preference';
import { confirmDelete, tryOrTell } from '@/lib/confirm';
import { tagsText } from '@/lib/tags';
import { toLocalDate } from '@/lib/time';

import { CollectionChoice } from '../components/collection-choice';
import { Tags } from '../components/facts';
import {
  createBookmark,
  createCollection,
  deleteBookmark,
  deleteCollection,
  renameCollection,
  updateBookmark,
} from '../data/vault-repo';
import {
  bookmarkInputSchema,
  collectionInputSchema,
  domainOf,
  type BookmarkData,
  type BookmarkInput,
} from '../domain/schema';
import type { CollectionKind, CollectionRow } from '../domain/types';
import { useBookmark, useCollections } from '../hooks/use-vault';
import { bookmarkEditHref } from '../routes';

function BookmarkForm({
  defaults,
  submitLabel,
  onSubmit,
}: {
  defaults: BookmarkInput;
  submitLabel: string;
  onSubmit: (data: BookmarkData) => Promise<unknown>;
}) {
  const form = useAppForm(bookmarkInputSchema, defaults, onSubmit);
  const { control } = form;
  const focusRef = useFocusAfterOpen(defaults.url === '');
  return (
    <View className="gap-2xl">
      <FormText
        control={control}
        name="url"
        label="Web address"
        placeholder="Type or paste it"
        ref={focusRef}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <FormText
        control={control}
        name="title"
        label="Title (optional)"
        autoCapitalize="sentences"
      />
      <FormText control={control} name="description" label="Description (optional)" multiline />
      <CollectionChoice control={control} name="collection_id" kind="bookmarks" />
      <FormText
        control={control}
        name="tags"
        label="Tags (optional)"
        hint="Put commas between them."
        autoCapitalize="none"
      />
      <FormText control={control} name="notes" label="Your notes (optional)" multiline />
      <SaveButton title={submitLabel} state={form.formState} onPress={form.save} />
    </View>
  );
}

export function NewBookmarkScreen() {
  const create = usePlanWrite((db, data: BookmarkData) => createBookmark(db, data));
  return (
    <Screen>
      <BookmarkForm
        submitLabel="Save bookmark"
        defaults={{
          url: '',
          title: null,
          description: null,
          collection_id: null,
          tags: '',
          notes: null,
        }}
        onSubmit={async (data) => {
          await create.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

export function EditBookmarkScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: bookmark, isPending } = useBookmark(id);
  const save = usePlanWrite((db, data: BookmarkData) => updateBookmark(db, id, data));
  if (isPending) return <Screen>{null}</Screen>;
  if (!bookmark) return <Gone what="bookmark" />;
  return (
    <Screen>
      <BookmarkForm
        submitLabel="Save changes"
        defaults={{
          url: bookmark.url,
          title: bookmark.title,
          description: bookmark.description,
          collection_id: bookmark.collection_id,
          tags: tagsText(bookmark.tags),
          notes: bookmark.notes,
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

export function BookmarkScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cal = useCalendar();
  const { data: bookmark, isPending } = useBookmark(id);
  const remove = usePlanWrite((db) => deleteBookmark(db, id));
  if (isPending) return <Screen>{null}</Screen>;
  if (!bookmark) return <Gone what="bookmark" />;
  const saved = formatDate(toLocalDate(new Date(bookmark.created_at)), cal, 'dayMonthYear');
  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label="Edit this bookmark"
              onPress={() => router.push(bookmarkEditHref(id))}
            />
          ),
        }}
      />
      <View className="gap-xs">
        <ThemedText variant="title-2" accessibilityRole="header">
          {bookmark.title ?? domainOf(bookmark.url)}
        </ThemedText>
        <ThemedText tone="muted">
          {[domainOf(bookmark.url), bookmark.collection_name, `Saved ${saved}`]
            .filter(Boolean)
            .join(' · ')}
        </ThemedText>
      </View>
      <Button
        title="Open in the browser"
        size="lg"
        onPress={() => void tryOrTell(() => Linking.openURL(bookmark.url))}
      />
      {bookmark.description ? <ThemedText>{bookmark.description}</ThemedText> : null}
      {bookmark.notes ? (
        <FormSection title="Your notes">
          <ThemedText selectable>{bookmark.notes}</ThemedText>
        </FormSection>
      ) : null}
      <Tags json={bookmark.tags} />
      <ThemedText variant="footnote" tone="muted" selectable>
        {bookmark.url}
      </ThemedText>
      <Button
        title="Delete bookmark"
        variant="destructive"
        onPress={() =>
          confirmDelete('Delete this bookmark?', 'This can’t be undone.', async () => {
            await remove.mutateAsync(undefined);
            router.back();
          })
        }
      />
    </Screen>
  );
}

/** Name a new collection of notes or bookmarks, or rename or delete one. */
export function CollectionScreen() {
  const params = useLocalSearchParams<{ kind?: string; id?: string }>();
  const kind: CollectionKind = params.kind === 'bookmarks' ? 'bookmarks' : 'notes';
  const { data: collections } = useCollections(kind);
  if (!collections) return <Screen>{null}</Screen>;
  const existing = collections.find((c) => c.id === params.id);
  if (params.id && !existing) return <Gone what="collection" />;
  return <CollectionForm kind={kind} existing={existing} />;
}

function CollectionForm({ kind, existing }: { kind: CollectionKind; existing?: CollectionRow }) {
  const focusRef = useFocusAfterOpen(!existing);
  const save = usePlanWrite(async (db, name: string) => {
    if (existing) await renameCollection(db, existing.id, name);
    else await createCollection(db, kind, name);
  });
  const remove = usePlanWrite(async (db) => {
    if (existing) await deleteCollection(db, existing);
  });
  const form = useAppForm(
    collectionInputSchema,
    { name: existing?.name ?? '' },
    async ({ name }) => {
      await save.mutateAsync(name);
      router.back();
    },
  );
  return (
    <Screen>
      <Stack.Screen options={{ title: existing ? 'Edit collection' : 'New collection' }} />
      <FormText
        control={form.control}
        name="name"
        label="Name"
        ref={focusRef}
        autoCapitalize="sentences"
      />
      <SaveButton
        title={existing ? 'Save changes' : 'Add collection'}
        state={form.formState}
        onPress={form.save}
      />
      {existing ? (
        <Button
          title="Delete collection"
          variant="destructive"
          onPress={() =>
            confirmDelete(`Delete ${existing.name}?`, `The ${kind} in it stay.`, async () => {
              await remove.mutateAsync(undefined);
              router.back();
            })
          }
        />
      ) : null}
    </Screen>
  );
}
