import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChoicePills } from '@/components/choice-pills';
import { EmptyState } from '@/components/empty-state';
import { Fab, FAB_CLEARANCE } from '@/components/fab';
import { FormSection } from '@/components/form/fields';
import { Gone } from '@/components/gone';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { LinkRow } from '@/components/link-row';
import { Screen } from '@/components/screen';
import { TabHeader } from '@/components/tab-header';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { getAppDb } from '@/lib/db/app-db';
import { useTheme } from '@/theme';

import { DocumentList } from '../components/document-list';
import { bucket } from '../data/bucket';
import type { DocumentItem } from '../data/documents-repo';
import { cleanUpStrays } from '../data/strays';
import { byInstitution, matchesDocument } from '../domain/find';
import { DOCUMENT_CATEGORIES, type FolderRow } from '../domain/types';
import { useDocuments, useFolders, useTrash } from '../hooks/use-documents';
import { folderFormHref, folderHref, newDocumentHref, trashHref } from '../routes';

/** The Documents tab: search, folders, and everything filed. */
export function DocumentsScreen() {
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [show, setShow] = useState('');
  const { data: all, isPending } = useDocuments();
  const { data: folders = [] } = useFolders();
  const { data: trash = [] } = useTrash();
  const query = useDeferredValue(text).trim();

  // Files an interrupted upload or an offline delete left online.
  useEffect(() => {
    void cleanUpStrays(getAppDb(), bucket).catch(() => {});
  }, []);

  if (isPending || !all) {
    return (
      <Screen edges={['top']}>
        <TabHeader title="Documents" />
      </Screen>
    );
  }
  const trashLink =
    trash.length > 0 ? (
      <Button
        title={`Trash (${trash.length})`}
        variant="ghost"
        onPress={() => router.push(trashHref)}
      />
    ) : null;
  if (all.length === 0 && folders.length === 0) {
    return (
      <Screen edges={['top']}>
        <TabHeader title="Documents" />
        <Card padded={false}>
          <EmptyState
            title="No documents yet"
            description="Your citizenship, passport, marksheets and bills in one private place, with a reminder before they expire."
            icon={<Icon name="documents" color={colors['ink-muted']} size={28} />}
          >
            <Button title="Add a document" onPress={() => router.push(newDocumentHref())} />
          </EmptyState>
        </Card>
        {trashLink}
      </Screen>
    );
  }

  const live = all.filter((d) => !d.archived_at);
  const used = DOCUMENT_CATEGORIES.filter((c) => live.some((d) => d.category === c.value));
  const archived = all.length - live.length;
  const everything = query === '' && show === '';
  const pool = show === 'archived' ? all.filter((d) => d.archived_at) : query ? all : live;
  const found = pool.filter(
    (d) =>
      (query === '' || matchesDocument(d, query)) &&
      (show === '' ||
        show === 'archived' ||
        (show === 'favourites' ? d.favourite === 1 : d.category === show)) &&
      // Filed documents are inside their folder, not in the first list too.
      (!everything || d.folder_name === null),
  );
  return (
    <View className="flex-1 bg-canvas">
      <Screen edges={['top']}>
        <TabHeader title="Documents" />
        <TextField
          label="Search"
          value={text}
          onChangeText={setText}
          placeholder="Name, tag, category or notes"
          returnKeyType="search"
          clearButtonMode="while-editing"
          autoCorrect={false}
        />
        <ChoicePills
          label="Show"
          scroll
          value={show}
          onChange={setShow}
          choices={[
            { value: '', label: 'All' },
            { value: 'favourites', label: 'Favourites' },
            ...used,
            ...(archived > 0 ? [{ value: 'archived', label: 'Archived' }] : []),
          ]}
        />
        {everything ? <Folders folders={folders} parent={null} documents={live} /> : null}
        <Found
          items={found}
          grouped={show === 'academic'}
          empty={everything ? null : 'Nothing found.'}
        />
        {trashLink}
        <View style={{ height: FAB_CLEARANCE }} />
      </Screen>
      <Fab label="Add a document" onPress={() => router.push(newDocumentHref())} />
    </View>
  );
}

function Found({
  items,
  grouped,
  empty,
}: {
  items: readonly DocumentItem[];
  grouped: boolean;
  empty: string | null;
}) {
  if (items.length === 0) {
    return empty ? (
      <ThemedText tone="muted" className="text-center">
        {empty}
      </ThemedText>
    ) : null;
  }
  if (!grouped) return <DocumentList items={items} />;
  return byInstitution(items).map((g) => (
    <FormSection key={g.title} title={g.title}>
      <DocumentList items={g.items} />
    </FormSection>
  ));
}

function Folders({
  folders,
  parent,
  documents,
}: {
  folders: readonly FolderRow[];
  parent: string | null;
  documents: readonly DocumentItem[];
}) {
  const here = folders.filter((f) => f.parent_id === parent);
  const inside = (id: string) => {
    const docs = documents.filter((d) => d.folder_id === id).length;
    const subs = folders.filter((f) => f.parent_id === id).length;
    return [
      docs === 1 ? '1 document' : `${docs} documents`,
      subs > 0 ? (subs === 1 ? '1 folder' : `${subs} folders`) : null,
    ]
      .filter(Boolean)
      .join(' · ');
  };
  return (
    <FormSection title="Folders">
      {here.length > 0 ? (
        <Card padded={false} className="p-xs">
          {here.map((f) => (
            <LinkRow
              key={f.id}
              icon="folder"
              title={f.name}
              detail={inside(f.id)}
              onPress={() => router.push(folderHref(f.id))}
            />
          ))}
        </Card>
      ) : null}
      <Button
        title="New folder"
        variant="outline"
        onPress={() => router.push(folderFormHref({ parentId: parent ?? undefined }))}
      />
    </FormSection>
  );
}

export function FolderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: folders } = useFolders();
  const { data: documents } = useDocuments();
  if (!folders || !documents) return <Screen>{null}</Screen>;
  const folder = folders.find((f) => f.id === id);
  if (!folder) return <Gone what="folder" />;
  const live = documents.filter((d) => !d.archived_at);
  return (
    <Screen>
      <Stack.Screen
        options={{
          title: folder.name,
          headerRight: () => (
            <IconButton
              icon="pencil"
              label={`Edit ${folder.name}`}
              onPress={() => router.push(folderFormHref({ id }))}
            />
          ),
        }}
      />
      <Found
        items={live.filter((d) => d.folder_id === id)}
        grouped={false}
        empty="No documents in here yet."
      />
      <Button
        title="Add a document here"
        onPress={() => router.push(newDocumentHref({ folderId: id }))}
      />
      <Folders folders={folders} parent={id} documents={live} />
    </Screen>
  );
}
