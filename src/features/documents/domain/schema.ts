import { z } from 'zod';

import { remindFields } from '@/features/money/domain/planning-schema';
import { optionalText } from '@/features/money/domain/schema';
import { tagsField } from '@/lib/tags';
import { isLocalDate } from '@/lib/time';

import { DOCUMENT_CATEGORIES, type DocumentCategory } from './types';

const optionalDay = z
  .string()
  .refine(isLocalDate, { error: 'Pick a valid day.' })
  .nullable()
  .default(null);

export const documentInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, { error: 'Give the document a name.' })
      .max(120, { error: 'Keep the name under 120 characters.' }),
    description: optionalText(2000),
    category: z
      .enum(DOCUMENT_CATEGORIES.map((c) => c.value) as [DocumentCategory, ...DocumentCategory[]])
      .default('misc'),
    folder_id: z.string().nullable().default(null),
    issue_day: optionalDay,
    expiry_day: optionalDay,
    institution: optionalText(100),
    qualification: optionalText(100),
    semester: optionalText(60),
    examination: optionalText(100),
    result_day: optionalDay,
    tags: tagsField,
    notes: optionalText(5000),
    ...remindFields(30),
  })
  .refine((v) => !v.expiry_day || !v.issue_day || v.expiry_day >= v.issue_day, {
    error: 'It would expire before it was issued.',
    path: ['expiry_day'],
  })
  .transform((v) => ({
    ...v,
    // The academic details are hidden for other categories, so they aren't kept either.
    ...(v.category === 'academic'
      ? {}
      : {
          institution: null,
          qualification: null,
          semester: null,
          examination: null,
          result_day: null,
        }),
    remind: v.expiry_day ? v.remind : (0 as const),
  }));
export type DocumentInput = z.input<typeof documentInputSchema>;
export type DocumentData = z.output<typeof documentInputSchema>;

export const folderInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: 'Give the folder a name.' })
    .max(60, { error: 'Keep the name under 60 characters.' }),
});
export type FolderInput = z.input<typeof folderInputSchema>;
export type FolderData = z.output<typeof folderInputSchema>;
