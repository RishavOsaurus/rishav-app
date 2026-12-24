import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { FormText } from '@/components/form/fields';
import { SaveButton } from '@/components/form/save-button';
import { useAppForm } from '@/components/form/use-app-form';
import { Gone } from '@/components/gone';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { setReceipt } from '@/features/money/data/transactions-repo';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { confirmDelete } from '@/lib/confirm';
import { tagsText } from '@/lib/tags';

import { DocumentForm, EMPTY_DOCUMENT } from '../components/document-form';
import { DocumentList } from '../components/document-list';
import { PickButtons } from '../components/pick-buttons';
import { bucket } from '../data/bucket';
import { createFolder, deleteFolder, renameFolder, updateDocument } from '../data/documents-repo';
import type { Picked } from '../data/pick';
import { addDocument, deleteForGood } from '../data/upload';
import { kindText, nameFromFile, sizeText } from '../domain/files';
import { folderInputSchema, type DocumentData } from '../domain/schema';
import type { FolderRow } from '../domain/types';
import { uploadTo, useDocument, useFolders, useTrash } from '../hooks/use-documents';

/** Choose the file first, then say what it is. */
export function NewDocumentScreen() {
  const { folderId, receiptFor } = useLocalSearchParams<{
    folderId?: string;
    receiptFor?: string;
  }>();
  const [file, setFile] = useState<Picked | null>(null);
  const held = useRef<Picked | null>(null);
  // Leaving deletes the phone's temporary copy, saved or not.
  useEffect(() => () => held.current?.drop(), []);
  const add = usePlanWrite(async (db, { picked, data }: { picked: Picked; data: DocumentData }) => {
    const doc = await addDocument(uploadTo(db), picked, data);
    if (receiptFor) await setReceipt(db, receiptFor, doc.id);
  });
  const choose = (picked: Picked) => {
    held.current?.drop();
    held.current = picked;
    setFile(picked);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: receiptFor ? 'Attach a receipt' : 'New document' }} />
      {file ? (
        <>
          <Card className="gap-xs">
            <ThemedText weight="semibold">{file.name}</ThemedText>
            <ThemedText variant="footnote" tone="muted">
              {`${kindText(file.type)}, ${sizeText(file.size)}`}
            </ThemedText>
            <Button title="Choose another" variant="ghost" onPress={() => setFile(null)} />
          </Card>
          <DocumentForm
            key={file.name}
            submitLabel="Save document"
            defaults={{
              ...EMPTY_DOCUMENT,
              name: receiptFor ? 'Receipt' : nameFromFile(file.name),
              category: receiptFor ? 'financial' : 'misc',
              folder_id: folderId ?? null,
            }}
            onSubmit={async (data) => {
              await add.mutateAsync({ picked: file, data });
              router.back();
            }}
          />
        </>
      ) : (
        <>
          <ThemedText tone="muted">
            PDF, photo, text, Word, Excel or PowerPoint, up to 50 MB. It’s kept in your private
            online storage, not on this phone.
          </ThemedText>
          <PickButtons onPicked={choose} />
        </>
      )}
    </Screen>
  );
}

export function EditDocumentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: doc, isPending } = useDocument(id);
  const save = usePlanWrite((db, data: DocumentData) => updateDocument(db, id, data));
  if (isPending) return <Screen>{null}</Screen>;
  if (!doc) return <Gone what="document" />;
  return (
    <Screen>
      <DocumentForm
        submitLabel="Save changes"
        defaults={{
          name: doc.name,
          description: doc.description,
          category: doc.category,
          folder_id: doc.folder_id,
          issue_day: doc.issue_day,
          expiry_day: doc.expiry_day,
          institution: doc.institution,
          qualification: doc.qualification,
          semester: doc.semester,
          examination: doc.examination,
          result_day: doc.result_day,
          tags: tagsText(doc.tags),
          notes: doc.notes,
          // Without an expiry day there was nothing to remind about; start with it on.
          remind: doc.expiry_day ? doc.remind === 1 : true,
          remind_before: doc.remind_before,
          alert_style: doc.alert_style,
          remind_time: doc.remind_time,
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

export function FolderFormScreen() {
  const { id, parentId } = useLocalSearchParams<{ id?: string; parentId?: string }>();
  const { data: folders } = useFolders();
  if (!folders) return <Screen>{null}</Screen>;
  const folder = folders.find((f) => f.id === id);
  if (id && !folder) return <Gone what="folder" />;
  return <FolderForm folder={folder} parentId={parentId ?? null} />;
}

function FolderForm({ folder, parentId }: { folder?: FolderRow; parentId: string | null }) {
  const focusRef = useFocusAfterOpen(!folder);
  const save = usePlanWrite(async (db, name: string) => {
    if (folder) await renameFolder(db, folder.id, name);
    else await createFolder(db, { name, parent_id: parentId });
  });
  const remove = usePlanWrite(async (db) => {
    if (folder) await deleteFolder(db, folder.id);
  });
  const form = useAppForm(folderInputSchema, { name: folder?.name ?? '' }, async ({ name }) => {
    await save.mutateAsync(name);
    router.back();
  });
  return (
    <Screen>
      <Stack.Screen options={{ title: folder ? 'Edit folder' : 'New folder' }} />
      <FormText
        control={form.control}
        name="name"
        label="Name"
        ref={focusRef}
        autoCapitalize="sentences"
      />
      <SaveButton
        title={folder ? 'Save changes' : 'Add folder'}
        state={form.formState}
        onPress={form.save}
      />
      {folder ? (
        <Button
          title="Delete folder"
          variant="destructive"
          onPress={() =>
            confirmDelete(
              `Delete ${folder.name}?`,
              'What’s inside is kept and moves up a level.',
              async () => {
                await remove.mutateAsync(undefined);
                router.dismiss(2);
              },
            )
          }
        />
      ) : null}
    </Screen>
  );
}

export function TrashScreen() {
  const { data: trash, isPending } = useTrash();
  const empty = usePlanWrite((db, ids: string[]) => deleteForGood({ db, bucket }, ids));
  if (isPending || !trash) return <Screen>{null}</Screen>;
  if (trash.length === 0) {
    return (
      <Screen>
        <Card padded={false}>
          <EmptyState title="The trash is empty" description="Deleted documents wait here first." />
        </Card>
      </Screen>
    );
  }
  return (
    <Screen>
      <ThemedText tone="muted">
        Documents stay here until you delete them for good. Tap one to put it back.
      </ThemedText>
      <DocumentList items={trash} />
      <Button
        title="Empty the trash"
        variant="destructive"
        loading={empty.isPending}
        onPress={() =>
          confirmDelete(
            trash.length === 1 ? 'Delete 1 document?' : `Delete ${trash.length} documents?`,
            'Their files are deleted for good. This can’t be undone.',
            () => empty.mutateAsync(trash.map((d) => d.id)),
          )
        }
      />
    </Screen>
  );
}
