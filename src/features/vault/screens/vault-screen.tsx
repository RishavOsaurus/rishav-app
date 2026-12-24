import { router } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChoicePills } from '@/components/choice-pills';
import { EmptyState } from '@/components/empty-state';
import { Fab, FAB_CLEARANCE } from '@/components/fab';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { TabHeader } from '@/components/tab-header';
import { TextField } from '@/components/text-field';
import { useTheme } from '@/theme';

import { useBookmarks, useJournal, useMemories, useNotes } from '../hooks/use-vault';
import { newBookmarkHref, newEntryHref, newMemoryHref, newNoteHref } from '../routes';
import { BookmarksView, JournalView, MemoriesView, NotesView } from './vault-views';

type Part = 'notes' | 'journal' | 'memories' | 'bookmarks';
const ADD = {
  notes: { label: 'New note', href: newNoteHref() },
  journal: { label: 'New journal entry', href: newEntryHref() },
  memories: { label: 'New memory', href: newMemoryHref },
  bookmarks: { label: 'New bookmark', href: newBookmarkHref },
} as const;

/** The Vault tab: notes, the journal, memories and bookmarks. */
export function VaultScreen() {
  const { colors } = useTheme();
  const [part, setPart] = useState<Part>('notes');
  const [text, setText] = useState('');
  const query = useDeferredValue(text).trim();
  const { data: notes } = useNotes();
  const { data: journal } = useJournal();
  const { data: memories } = useMemories();
  const { data: bookmarks } = useBookmarks();

  if (!notes || !journal || !memories || !bookmarks) {
    return (
      <Screen edges={['top']}>
        <TabHeader title="Vault" />
      </Screen>
    );
  }
  const counts = { notes, journal, memories, bookmarks };
  if (Object.values(counts).every((list) => list.length === 0)) {
    return (
      <Screen edges={['top']}>
        <TabHeader title="Vault" />
        <Card padded={false}>
          <EmptyState
            title="The vault is empty"
            description="Your notes, journal, memories and bookmarks, behind the app lock."
            icon={<Icon name="vault" color={colors['ink-muted']} size={28} />}
          >
            <Button title="Write a note" onPress={() => router.push(newNoteHref())} />
            <Button
              title="Write about today"
              variant="ghost"
              onPress={() => router.push(newEntryHref())}
            />
            <Button
              title="Add a memory"
              variant="ghost"
              onPress={() => router.push(newMemoryHref)}
            />
            <Button
              title="Save a bookmark"
              variant="ghost"
              onPress={() => router.push(newBookmarkHref)}
            />
          </EmptyState>
        </Card>
      </Screen>
    );
  }
  return (
    <View className="flex-1 bg-canvas">
      <Screen edges={['top']}>
        <TabHeader title="Vault" />
        <ChoicePills
          kind="tabs"
          label="Vault view"
          scroll
          value={part}
          onChange={setPart}
          choices={[
            { value: 'notes', label: 'Notes' },
            { value: 'journal', label: 'Journal' },
            { value: 'memories', label: 'Memories' },
            { value: 'bookmarks', label: 'Bookmarks' },
          ]}
        />
        {counts[part].length > 0 ? (
          <TextField
            label="Search"
            value={text}
            onChangeText={setText}
            placeholder={`Search your ${part}`}
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoCorrect={false}
          />
        ) : null}
        {part === 'notes' ? <NotesView notes={notes} query={query} /> : null}
        {part === 'journal' ? <JournalView entries={journal} query={query} /> : null}
        {part === 'memories' ? <MemoriesView memories={memories} query={query} /> : null}
        {part === 'bookmarks' ? <BookmarksView bookmarks={bookmarks} query={query} /> : null}
        <View style={{ height: FAB_CLEARANCE }} />
      </Screen>
      <Fab label={ADD[part].label} onPress={() => router.push(ADD[part].href)} />
    </View>
  );
}
