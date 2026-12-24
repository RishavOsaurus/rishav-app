import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormSection } from '@/components/form/fields';
import { Gone } from '@/components/gone';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { LinkRow } from '@/components/link-row';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { formatDate } from '@/lib/calendar/format';
import { useCalendar } from '@/lib/calendar/preference';
import { confirmDelete, tryOrTell } from '@/lib/confirm';
import { readList } from '@/lib/tags';
import { toLocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { expiryText } from '../components/document-list';
import { PickButtons } from '../components/pick-buttons';
import { bucket } from '../data/bucket';
import { markDocument, type DocumentItem } from '../data/documents-repo';
import { shareFile, viewFile } from '../data/open';
import { addVersion, deleteForGood, removeVersion, type PickedFile } from '../data/upload';
import { isImage, kindText, sizeText } from '../domain/files';
import { folderPath } from '../domain/find';
import { categoryLabel, type VersionRow } from '../domain/types';
import {
  uploadTo,
  useDocument,
  useFolders,
  usePhotoLink,
  useVersions,
} from '../hooks/use-documents';
import { documentEditHref } from '../routes';

/** One document: open it, share it, its details and older files. Pen to edit. */
export function DocumentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const cal = useCalendar();
  const { data: doc, isPending } = useDocument(id);
  const { data: folders = [] } = useFolders();
  const mark = usePlanWrite((db, m: Parameters<typeof markDocument>[2]) => markDocument(db, id, m));
  const removeAll = usePlanWrite((db) => deleteForGood({ db, bucket }, [id]));
  const [sharing, setSharing] = useState(false);
  if (isPending) return <Screen>{null}</Screen>;
  if (!doc) return <Gone what="document" />;

  const day = (d: string | null) => (d ? formatDate(d, cal, 'dayMonthYear') : null);
  const facts: [string, string | null][] = [
    ['Category', categoryLabel(doc.category)],
    ['Folder', folderPath(doc.folder_id, folders) || null],
    ['Issued', day(doc.issue_day)],
    ['Institution', doc.institution],
    ['Qualification', doc.qualification],
    ['Semester', doc.semester],
    ['Examination', doc.examination],
    ['Result day', day(doc.result_day)],
    ['Tags', readList(doc.tags).join(', ') || null],
    ['Added', day(toLocalDate(new Date(doc.created_at)))],
    ['File', `${kindText(doc.file_type)}, ${sizeText(doc.file_size)}`],
  ];
  const share = () =>
    void tryOrTell(async () => {
      setSharing(true);
      try {
        await shareFile(doc.name, doc);
      } finally {
        setSharing(false);
      }
    });

  if (doc.trashed_at) {
    return (
      <Screen>
        <Title doc={doc} />
        <ThemedText tone="muted">This document is in the trash.</ThemedText>
        <Button
          title="Put it back"
          onPress={() => void tryOrTell(() => mark.mutateAsync({ trashed: false }))}
        />
        <Button
          title="Delete for good"
          variant="destructive"
          onPress={() =>
            confirmDelete(
              `Delete ${doc.name} for good?`,
              'Every version of the file is deleted. This can’t be undone.',
              async () => {
                await removeAll.mutateAsync(undefined);
                router.back();
              },
            )
          }
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <View className="flex-row">
              <IconButton
                icon={doc.favourite ? 'starFilled' : 'star'}
                label={doc.favourite ? 'Remove from favourites' : 'Add to favourites'}
                onPress={() =>
                  void tryOrTell(() => mark.mutateAsync({ favourite: !doc.favourite }))
                }
              />
              <IconButton
                icon="pencil"
                label={`Edit ${doc.name}`}
                onPress={() => router.push(documentEditHref(id))}
              />
            </View>
          ),
        }}
      />
      <Title doc={doc} />
      {doc.expiry_day ? (
        <ThemedText weight="semibold" tone={doc.expiry_day < today ? 'danger' : 'default'}>
          {expiryText(doc.expiry_day, today, cal)}
        </ThemedText>
      ) : null}
      {isImage(doc.file_type) ? <Photo doc={doc} /> : null}
      <View className="gap-sm">
        <Button title="Open" size="lg" onPress={() => void tryOrTell(() => viewFile(doc))} />
        <Button title="Share or save a copy" variant="outline" loading={sharing} onPress={share} />
      </View>
      {doc.description ? <ThemedText>{doc.description}</ThemedText> : null}
      <Card className="gap-md">
        {facts.map(([label, value]) =>
          value ? (
            <View
              key={label}
              accessible
              accessibilityLabel={`${label}: ${value}`}
              className="flex-row flex-wrap items-baseline justify-between gap-x-md"
            >
              <ThemedText tone="muted">{label}</ThemedText>
              <ThemedText className="shrink text-right">{value}</ThemedText>
            </View>
          ) : null,
        )}
      </Card>
      {doc.notes ? (
        <FormSection title="Notes">
          <ThemedText>{doc.notes}</ThemedText>
        </FormSection>
      ) : null}
      <Versions doc={doc} />
      <View className="gap-sm">
        <Button
          title={doc.archived_at ? 'Take out of the archive' : 'Archive'}
          variant="outline"
          onPress={() => void tryOrTell(() => mark.mutateAsync({ archived: !doc.archived_at }))}
        />
        <Button
          title="Move to trash"
          variant="destructive"
          onPress={() =>
            void tryOrTell(async () => {
              await mark.mutateAsync({ trashed: true });
              router.back();
            })
          }
        />
      </View>
    </Screen>
  );
}

const Title = ({ doc }: { doc: DocumentItem }) => (
  <ThemedText variant="title-2" accessibilityRole="header">
    {doc.name}
  </ThemedText>
);

function Photo({ doc }: { doc: DocumentItem }) {
  const { colors } = useTheme();
  const { data: url, isError, isPending } = usePhotoLink(doc.storage_path);
  if (isPending) return <ActivityIndicator color={colors.accent} />;
  if (isError) {
    return (
      <Card className="flex-row items-center gap-md">
        <Icon name="photo" color={colors['ink-muted']} size={20} />
        <ThemedText tone="muted" className="flex-1">
          Photos are kept online, so this one needs a connection.
        </ThemedText>
      </Card>
    );
  }
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={`Photo of ${doc.name}. Open it larger.`}
      onPress={() => void tryOrTell(() => viewFile(doc))}
    >
      <Image
        source={{ uri: url }}
        // Memory only: a document's picture is never written to the phone's storage.
        cachePolicy="memory"
        contentFit="contain"
        transition={150}
        style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 16 }}
      />
    </Pressable>
  );
}

function Versions({ doc }: { doc: DocumentItem }) {
  const cal = useCalendar();
  const [adding, setAdding] = useState(false);
  const { data: versions = [] } = useVersions(doc.id);
  const add = usePlanWrite((db, file: PickedFile) => addVersion(uploadTo(db), doc.id, file));
  const remove = usePlanWrite((db, v: VersionRow) => removeVersion({ db, bucket }, v));
  const describe = (v: VersionRow) =>
    `${formatDate(toLocalDate(new Date(v.created_at)), cal, 'dayMonthYear')} · ${sizeText(v.file_size)}`;
  return (
    <FormSection title="Versions">
      {versions.length > 1 ? (
        <Card padded={false} className="p-xs">
          {versions.map((v, i) => (
            <LinkRow
              key={v.id}
              title={`Version ${v.version}`}
              detail={`${describe(v)}${i === 0 ? ' · Current' : ''}`}
              onPress={() => void tryOrTell(() => viewFile(v))}
            />
          ))}
        </Card>
      ) : null}
      {adding ? (
        <PickButtons
          busy={add.isPending}
          onPicked={async (file) => {
            try {
              await add.mutateAsync(file);
              setAdding(false);
            } finally {
              file.drop();
            }
          }}
        />
      ) : (
        <Button title="Add a newer version" variant="outline" onPress={() => setAdding(true)} />
      )}
      {versions.length > 1 ? (
        <Button
          title="Delete the newest version"
          variant="ghost"
          onPress={() =>
            confirmDelete(
              `Delete version ${versions[0].version}?`,
              `Version ${versions[1].version} becomes the current one.`,
              () => remove.mutateAsync(versions[0]),
            )
          }
        />
      ) : null}
    </FormSection>
  );
}
