import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { FormText } from '@/components/form/fields';
import { FormLinks } from '@/components/form/link-picker';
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
import { readList, tagsText } from '@/lib/tags';
import { toLocalDate } from '@/lib/time';

import { CollectionChoice } from '../components/collection-choice';
import { LinkedRows, Tags } from '../components/facts';
import { Markdown } from '../components/markdown';
import {
  createNote,
  deleteNote,
  markNote,
  relatedNotes,
  tickNote,
  updateNote,
} from '../data/vault-repo';
import { noteInputSchema, type NoteData, type NoteInput } from '../domain/schema';
import { noteTitle } from '../domain/text';
import { useNote, useNotes } from '../hooks/use-vault';
import { noteEditHref, noteHref } from '../routes';

function NoteForm({
  id,
  defaults,
  submitLabel,
  onSubmit,
}: {
  id?: string;
  defaults: NoteInput;
  submitLabel: string;
  onSubmit: (data: NoteData) => Promise<unknown>;
}) {
  const { data: notes = [] } = useNotes();
  const form = useAppForm(noteInputSchema, defaults, onSubmit, { guard: true });
  const { control } = form;
  const focusRef = useFocusAfterOpen(!id);
  return (
    <View className="gap-2xl">
      <FormText
        control={control}
        name="title"
        label="Title (optional)"
        ref={focusRef}
        autoCapitalize="sentences"
      />
      <FormText
        control={control}
        name="body"
        label="Note"
        multiline
        autoCapitalize="sentences"
        style={{ minHeight: 240 }}
        hint="# heading, **bold**, - list, - [ ] checkbox, > quote"
      />
      <SaveButton title={submitLabel} state={form.formState} onPress={form.save} />
      <CollectionChoice control={control} name="collection_id" kind="notes" />
      <FormText
        control={control}
        name="tags"
        label="Tags (optional)"
        hint="Put commas between them."
        autoCapitalize="none"
      />
      <FormLinks
        control={control}
        name="note_ids"
        label="Related notes"
        addLabel="Link a note"
        options={notes.filter((n) => n.id !== id).map((n) => ({ id: n.id, label: noteTitle(n) }))}
      />
    </View>
  );
}

export function NewNoteScreen() {
  const { collectionId } = useLocalSearchParams<{ collectionId?: string }>();
  const create = usePlanWrite((db, data: NoteData) => createNote(db, data));
  return (
    <Screen>
      <NoteForm
        submitLabel="Save note"
        defaults={{
          title: '',
          body: '',
          collection_id: collectionId ?? null,
          tags: '',
          note_ids: [],
        }}
        onSubmit={async (data) => {
          await create.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

export function EditNoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: note, isPending } = useNote(id);
  const save = usePlanWrite((db, data: NoteData) => updateNote(db, id, data));
  if (isPending) return <Screen>{null}</Screen>;
  if (!note) return <Gone what="note" />;
  return (
    <Screen>
      <NoteForm
        id={id}
        submitLabel="Save changes"
        defaults={{
          title: note.title,
          body: note.body,
          collection_id: note.collection_id,
          tags: tagsText(note.tags),
          note_ids: readList(note.note_ids),
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

export function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cal = useCalendar();
  const { data: note, isPending } = useNote(id);
  const { data: all = [] } = useNotes();
  const mark = usePlanWrite((db, m: Parameters<typeof markNote>[2]) => markNote(db, id, m));
  const tick = usePlanWrite((db, line: number) => tickNote(db, id, line));
  const remove = usePlanWrite((db) => deleteNote(db, id));
  if (isPending) return <Screen>{null}</Screen>;
  if (!note) return <Gone what="note" />;
  const set = (m: Parameters<typeof markNote>[2]) => void tryOrTell(() => mark.mutateAsync(m));
  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <View className="flex-row">
              <IconButton
                icon={note.pinned ? 'pinFilled' : 'pin'}
                label={note.pinned ? 'Unpin' : 'Pin to the top'}
                onPress={() => set({ pinned: !note.pinned })}
              />
              <IconButton
                icon={note.favourite ? 'starFilled' : 'star'}
                label={note.favourite ? 'Remove from favourites' : 'Add to favourites'}
                onPress={() => set({ favourite: !note.favourite })}
              />
              <IconButton
                icon="pencil"
                label="Edit this note"
                onPress={() => router.push(noteEditHref(id))}
              />
            </View>
          ),
        }}
      />
      <View className="gap-xs">
        {note.title ? (
          <ThemedText variant="title" accessibilityRole="header">
            {note.title}
          </ThemedText>
        ) : null}
        <ThemedText variant="footnote" tone="muted">
          {[
            `Changed ${formatDate(toLocalDate(new Date(note.updated_at)), cal, 'dayMonthYear')}`,
            note.collection_name,
            note.archived_at ? 'Archived' : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </ThemedText>
      </View>
      <Markdown
        body={note.body}
        onToggle={(line) => void tryOrTell(() => tick.mutateAsync(line))}
      />
      <Tags json={note.tags} />
      <LinkedRows
        title="Related notes"
        icon="note"
        items={relatedNotes(note, all).map((n) => ({
          id: n.id,
          label: noteTitle(n),
          href: noteHref(n.id),
        }))}
      />
      <View className="gap-sm">
        <Button
          title={note.archived_at ? 'Take out of the archive' : 'Archive'}
          variant="outline"
          onPress={() => set({ archived: !note.archived_at })}
        />
        <Button
          title="Delete note"
          variant="destructive"
          onPress={() =>
            confirmDelete('Delete this note?', 'This can’t be undone.', async () => {
              await remove.mutateAsync(undefined);
              router.back();
            })
          }
        />
      </View>
    </Screen>
  );
}
