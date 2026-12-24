import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { ChoicePills } from '@/components/choice-pills';
import { FormDay, FormSection, FormText } from '@/components/form/fields';
import { SaveButton } from '@/components/form/save-button';
import { useAppForm } from '@/components/form/use-app-form';
import { Gone } from '@/components/gone';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { formatDate, weekdayLong } from '@/lib/calendar/format';
import { useCalendar, type CalendarKind } from '@/lib/calendar/preference';
import { confirmDelete } from '@/lib/confirm';
import { tagsText } from '@/lib/tags';
import { isLocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';

import { Tags } from '../components/facts';
import { Markdown } from '../components/markdown';
import { createJournalEntry, deleteJournalEntry, updateJournalEntry } from '../data/vault-repo';
import { journalInputSchema, type JournalData, type JournalInput } from '../domain/schema';
import { moodLabel, MOODS, periodTitle, templatesFor } from '../domain/text';
import type { JournalKind, JournalRow } from '../domain/types';
import { useJournalEntry } from '../hooks/use-vault';
import { entryEditHref } from '../routes';

/** "Thursday, 24 Dec 2026", or the month or year it looks back on. */
export const entryHeading = (
  e: Pick<JournalRow, 'kind' | 'day' | 'calendar'>,
  cal: CalendarKind,
): string =>
  e.kind === 'month' || e.kind === 'year'
    ? `Looking back on ${periodTitle(e.kind, e.day, e.calendar)}`
    : `${weekdayLong(e.day)}, ${formatDate(e.day, cal, 'dayMonthYear')}`;

function EntryForm({
  kind,
  defaults,
  submitLabel,
  onSubmit,
}: {
  kind: JournalKind;
  defaults: JournalInput;
  submitLabel: string;
  onSubmit: (data: JournalData) => Promise<unknown>;
}) {
  const today = useToday();
  const schema = useMemo(() => journalInputSchema(today), [today]);
  const form = useAppForm(schema, defaults, onSubmit, { guard: true });
  const { control, setValue, getValues } = form;
  const mood = useWatch({ control, name: 'mood' });
  const lookingBack = kind === 'month' || kind === 'year';
  return (
    <View className="gap-2xl">
      {lookingBack ? null : <FormDay control={control} name="day" label="Day" past />}
      <FormSection title={lookingBack ? 'How it felt overall' : 'How it felt'}>
        <ChoicePills
          label="Mood"
          value={mood ?? 0}
          onChange={(m) => setValue('mood', m === 0 ? null : m, { shouldDirty: true })}
          choices={[{ value: 0, label: 'Not said' }, ...MOODS]}
        />
      </FormSection>
      <FormText
        control={control}
        name="title"
        label="Title (optional)"
        autoCapitalize="sentences"
      />
      <FormText
        control={control}
        name="body"
        label="What happened"
        multiline
        autoCapitalize="sentences"
        style={{ minHeight: 240 }}
      />
      <FormSection title="Start from questions">
        <View className="flex-row flex-wrap gap-sm">
          {templatesFor(kind).map((t) => (
            <Button
              key={t.name}
              title={t.name}
              variant="outline"
              onPress={() => {
                // Added after what's there: nothing written is ever replaced.
                const body = getValues('body').trimEnd();
                setValue('body', body ? `${body}\n\n${t.body}` : t.body, { shouldDirty: true });
              }}
            />
          ))}
        </View>
      </FormSection>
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

const KINDS: readonly string[] = ['day', 'month', 'year'];

export function NewEntryScreen() {
  const params = useLocalSearchParams<{ kind?: string; day?: string }>();
  const today = useToday();
  const calendar = useCalendar();
  const kind = (KINDS.includes(params.kind ?? '') ? params.kind : 'day') as JournalKind;
  const day = params.day && isLocalDate(params.day) && params.day <= today ? params.day : today;
  const create = usePlanWrite((db, data: JournalData) =>
    createJournalEntry(db, { kind, calendar }, data),
  );
  return (
    <Screen>
      <Stack.Screen
        options={{
          title:
            kind === 'month' || kind === 'year'
              ? `Look back on ${periodTitle(kind, day, calendar)}`
              : 'New entry',
        }}
      />
      <EntryForm
        kind={kind}
        submitLabel="Save entry"
        defaults={{ day, title: null, body: '', mood: null, tags: '' }}
        onSubmit={async (data) => {
          await create.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

export function EditEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: entry, isPending } = useJournalEntry(id);
  const save = usePlanWrite((db, data: JournalData) => updateJournalEntry(db, id, data));
  if (isPending) return <Screen>{null}</Screen>;
  if (!entry) return <Gone what="entry" />;
  return (
    <Screen>
      <EntryForm
        kind={entry.kind}
        submitLabel="Save changes"
        defaults={{
          day: entry.day,
          title: entry.title,
          body: entry.body,
          mood: entry.mood,
          tags: tagsText(entry.tags),
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

export function EntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cal = useCalendar();
  const { data: entry, isPending } = useJournalEntry(id);
  const remove = usePlanWrite((db) => deleteJournalEntry(db, id));
  if (isPending) return <Screen>{null}</Screen>;
  if (!entry) return <Gone what="entry" />;
  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label="Edit this entry"
              onPress={() => router.push(entryEditHref(id))}
            />
          ),
        }}
      />
      <View className="gap-xs">
        <ThemedText variant="title-2" accessibilityRole="header">
          {entry.title ?? entryHeading(entry, cal)}
        </ThemedText>
        <ThemedText tone="muted">
          {[entry.title ? entryHeading(entry, cal) : null, moodLabel(entry.mood)]
            .filter(Boolean)
            .join(' · ')}
        </ThemedText>
      </View>
      <Markdown body={entry.body} />
      <Tags json={entry.tags} />
      <Button
        title="Delete entry"
        variant="destructive"
        onPress={() =>
          confirmDelete('Delete this entry?', 'This can’t be undone.', async () => {
            await remove.mutateAsync(undefined);
            router.back();
          })
        }
      />
    </Screen>
  );
}
