import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { FormDay, FormText } from '@/components/form/fields';
import { FormLinks } from '@/components/form/link-picker';
import { SaveButton } from '@/components/form/save-button';
import { useAppForm } from '@/components/form/use-app-form';
import { Gone } from '@/components/gone';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { useDocuments } from '@/features/documents/hooks/use-documents';
import { documentHref } from '@/features/documents/routes';
import { usePeople } from '@/features/people/hooks/use-people';
import { personHref } from '@/features/people/routes';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { formatDate } from '@/lib/calendar/format';
import { useCalendar } from '@/lib/calendar/preference';
import { confirmDelete } from '@/lib/confirm';
import { readList, tagsText } from '@/lib/tags';
import { useToday } from '@/lib/use-today';

import { LinkedRows, Tags } from '../components/facts';
import { Markdown } from '../components/markdown';
import { createMemory, deleteMemory, updateMemory } from '../data/vault-repo';
import { memoryInputSchema, type MemoryData, type MemoryInput } from '../domain/schema';
import { noteTitle } from '../domain/text';
import { useMemory, useNotes } from '../hooks/use-vault';
import { memoryEditHref, noteHref } from '../routes';

function MemoryForm({
  defaults,
  submitLabel,
  onSubmit,
}: {
  defaults: MemoryInput;
  submitLabel: string;
  onSubmit: (data: MemoryData) => Promise<unknown>;
}) {
  const today = useToday();
  const schema = useMemo(() => memoryInputSchema(today), [today]);
  const form = useAppForm(schema, defaults, onSubmit, { guard: true });
  const { control } = form;
  const focusRef = useFocusAfterOpen(defaults.title === '');
  const { data: people = [] } = usePeople();
  const { data: documents = [] } = useDocuments();
  const { data: notes = [] } = useNotes();
  return (
    <View className="gap-2xl">
      <FormText
        control={control}
        name="title"
        label="Title"
        placeholder="e.g. Trek to Poon Hill"
        ref={focusRef}
        autoCapitalize="sentences"
      />
      <FormDay control={control} name="day" label="When" past />
      <FormText control={control} name="location" label="Where (optional)" autoCapitalize="words" />
      <FormText
        control={control}
        name="description"
        label="What happened (optional)"
        multiline
        autoCapitalize="sentences"
        style={{ minHeight: 140 }}
      />
      <FormLinks
        control={control}
        name="person_ids"
        label="Who was there"
        addLabel="Add people"
        options={people.map((p) => ({ id: p.id, label: p.name }))}
      />
      <FormLinks
        control={control}
        name="document_ids"
        label="Documents and photos"
        addLabel="Link a document"
        options={documents.map((d) => ({ id: d.id, label: d.name }))}
      />
      <FormLinks
        control={control}
        name="note_ids"
        label="Notes"
        addLabel="Link a note"
        options={notes.map((n) => ({ id: n.id, label: noteTitle(n) }))}
      />
      <FormText
        control={control}
        name="tags"
        label="Tags (optional)"
        hint="Put commas between them."
        autoCapitalize="none"
      />
      <SaveButton title={submitLabel} state={form.formState} onPress={form.save} />
    </View>
  );
}

export function NewMemoryScreen() {
  const today = useToday();
  const create = usePlanWrite((db, data: MemoryData) => createMemory(db, data));
  return (
    <Screen>
      <MemoryForm
        submitLabel="Save memory"
        defaults={{
          title: '',
          description: null,
          day: today,
          location: null,
          person_ids: [],
          document_ids: [],
          note_ids: [],
          tags: '',
        }}
        onSubmit={async (data) => {
          await create.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

export function EditMemoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: memory, isPending } = useMemory(id);
  const save = usePlanWrite((db, data: MemoryData) => updateMemory(db, id, data));
  if (isPending) return <Screen>{null}</Screen>;
  if (!memory) return <Gone what="memory" />;
  return (
    <Screen>
      <MemoryForm
        submitLabel="Save changes"
        defaults={{
          title: memory.title,
          description: memory.description,
          day: memory.day,
          location: memory.location,
          person_ids: readList(memory.person_ids),
          document_ids: readList(memory.document_ids),
          note_ids: readList(memory.note_ids),
          tags: tagsText(memory.tags),
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

export function MemoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cal = useCalendar();
  const { data: memory, isPending } = useMemory(id);
  const { data: people = [] } = usePeople();
  const { data: documents = [] } = useDocuments();
  const { data: notes = [] } = useNotes();
  const remove = usePlanWrite((db) => deleteMemory(db, id));
  if (isPending) return <Screen>{null}</Screen>;
  if (!memory) return <Gone what="memory" />;
  // Links to things deleted since are left out.
  const linked = <T extends { id: string }>(json: string | null, all: readonly T[]) => {
    const ids = readList(json);
    return all.filter((x) => ids.includes(x.id));
  };
  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label={`Edit ${memory.title}`}
              onPress={() => router.push(memoryEditHref(id))}
            />
          ),
        }}
      />
      <View className="gap-xs">
        <ThemedText variant="title" accessibilityRole="header">
          {memory.title}
        </ThemedText>
        <ThemedText tone="muted">
          {[formatDate(memory.day, cal, 'dayMonthYear'), memory.location]
            .filter(Boolean)
            .join(' · ')}
        </ThemedText>
      </View>
      {memory.description ? <Markdown body={memory.description} /> : null}
      <Tags json={memory.tags} />
      <LinkedRows
        title="Who was there"
        icon="person"
        items={linked(memory.person_ids, people).map((p) => ({
          id: p.id,
          label: p.name,
          href: personHref(p.id),
        }))}
      />
      <LinkedRows
        title="Documents and photos"
        icon="documents"
        items={linked(memory.document_ids, documents).map((d) => ({
          id: d.id,
          label: d.name,
          href: documentHref(d.id),
        }))}
      />
      <LinkedRows
        title="Notes"
        icon="note"
        items={linked(memory.note_ids, notes).map((n) => ({
          id: n.id,
          label: noteTitle(n),
          href: noteHref(n.id),
        }))}
      />
      <Button
        title="Delete memory"
        variant="destructive"
        onPress={() =>
          confirmDelete(
            `Delete ${memory.title}?`,
            'The people, documents and notes stay.',
            async () => {
              await remove.mutateAsync(undefined);
              router.back();
            },
          )
        }
      />
    </Screen>
  );
}
