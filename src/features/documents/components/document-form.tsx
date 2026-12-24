import { useWatch } from 'react-hook-form';
import { View } from 'react-native';

import {
  FormChoice,
  FormOptionalDay,
  FormSection,
  FormText,
  RemindFields,
} from '@/components/form/fields';
import { SaveButton } from '@/components/form/save-button';
import { useAppForm } from '@/components/form/use-app-form';

import { folderPath } from '../domain/find';
import { documentInputSchema, type DocumentData, type DocumentInput } from '../domain/schema';
import { DOCUMENT_CATEGORIES } from '../domain/types';
import { useFolders } from '../hooks/use-documents';

export const EMPTY_DOCUMENT: DocumentInput = {
  name: '',
  description: null,
  category: 'misc',
  folder_id: null,
  issue_day: null,
  expiry_day: null,
  institution: null,
  qualification: null,
  semester: null,
  examination: null,
  result_day: null,
  tags: '',
  notes: null,
  remind: true,
  remind_before: 30,
  alert_style: 'notification',
  remind_time: '09:00',
};

export function DocumentForm({
  defaults,
  submitLabel,
  onSubmit,
}: {
  defaults: DocumentInput;
  submitLabel: string;
  onSubmit: (data: DocumentData) => Promise<unknown>;
}) {
  const { data: folders = [] } = useFolders();
  const form = useAppForm(documentInputSchema, defaults, onSubmit);
  const { control, setValue, formState } = form;
  const v = useWatch({ control }) as DocumentInput;

  return (
    <View className="gap-2xl">
      <FormText control={control} name="name" label="Name" autoCapitalize="sentences" />
      <FormChoice
        control={control}
        name="category"
        label="Category"
        choices={DOCUMENT_CATEGORIES}
      />
      {v.category === 'academic' ? (
        <FormSection title="Academic details (all optional)">
          <FormText
            control={control}
            name="institution"
            label="School, college or university"
            autoCapitalize="words"
          />
          <FormText
            control={control}
            name="qualification"
            label="Qualification"
            placeholder="e.g. SEE, +2, Bachelor"
          />
          <FormText control={control} name="semester" label="Semester or year" />
          <FormText control={control} name="examination" label="Examination" />
          <FormOptionalDay control={control} name="result_day" label="Result day" />
        </FormSection>
      ) : null}
      {folders.length > 0 ? (
        <FormChoice
          control={control}
          name="folder_id"
          label="Folder"
          none="No folder"
          choices={folders
            .map((f) => ({ value: f.id, label: folderPath(f.id, folders) }))
            .sort((a, b) => a.label.localeCompare(b.label))}
        />
      ) : null}
      <View>
        <FormOptionalDay control={control} name="issue_day" label="Issued" />
        <FormOptionalDay control={control} name="expiry_day" label="Expires" />
      </View>
      {v.expiry_day ? (
        <RemindFields
          value={{
            remind: v.remind ?? true,
            remind_before: v.remind_before ?? 30,
            alert_style: v.alert_style ?? 'notification',
            remind_time: v.remind_time ?? '09:00',
          }}
          ahead={[0, 7, 30, 90]}
          onChange={(r) => {
            setValue('remind', r.remind);
            setValue('remind_before', r.remind_before);
            setValue('alert_style', r.alert_style);
            setValue('remind_time', r.remind_time);
          }}
        />
      ) : null}
      <FormText
        control={control}
        name="tags"
        label="Tags (optional)"
        hint="Put commas between them."
        autoCapitalize="none"
      />
      <FormText control={control} name="description" label="Description (optional)" multiline />
      <FormText control={control} name="notes" label="Notes (optional)" multiline />
      <SaveButton title={submitLabel} state={formState} onPress={form.save} />
    </View>
  );
}
