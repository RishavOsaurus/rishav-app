import { z } from 'zod';

import { optionalText } from '@/features/money/domain/schema';
import { tagsField, writeList } from '@/lib/tags';
import { isLocalDate, type LocalDate } from '@/lib/time';

const ids = z
  .array(z.string())
  .max(200, { error: 'That’s too many.' })
  .default([])
  .transform(writeList);
const body = z.string().max(100_000, { error: 'This is too long. Split it into two.' });
const day = z.string().refine(isLocalDate, { error: 'Pick a valid day.' });
const past = (today: LocalDate) =>
  day.refine((d) => d <= today, { error: 'That day hasn’t happened yet.' });

export const noteInputSchema = z
  .object({
    title: z.string().trim().max(200, { error: 'Keep the title under 200 characters.' }),
    body,
    collection_id: z.string().nullable().default(null),
    tags: tagsField,
    note_ids: ids,
  })
  .refine((v) => v.title !== '' || v.body.trim() !== '', {
    error: 'Write something first.',
    path: ['body'],
  });
export type NoteInput = z.input<typeof noteInputSchema>;
export type NoteData = z.output<typeof noteInputSchema>;

export const journalInputSchema = (today: LocalDate) =>
  z
    .object({
      day: past(today),
      title: optionalText(200),
      body,
      mood: z.number().int().min(1).max(5).nullable().default(null),
      tags: tagsField,
    })
    .refine((v) => v.body.trim() !== '' || v.mood !== null, {
      error: 'Write something, or choose how you felt.',
      path: ['body'],
    });
export type JournalInput = z.input<ReturnType<typeof journalInputSchema>>;
export type JournalData = z.output<ReturnType<typeof journalInputSchema>>;

export const memoryInputSchema = (today: LocalDate) =>
  z.object({
    title: z
      .string()
      .trim()
      .min(1, { error: 'Give the memory a title.' })
      .max(200, { error: 'Keep the title under 200 characters.' }),
    description: optionalText(20_000),
    day: past(today),
    location: optionalText(200),
    person_ids: ids,
    document_ids: ids,
    note_ids: ids,
    tags: tagsField,
  });
export type MemoryInput = z.input<ReturnType<typeof memoryInputSchema>>;
export type MemoryData = z.output<ReturnType<typeof memoryInputSchema>>;

/** "example.com/page" → "https://example.com/page"; null when it isn't a web address. */
export function webAddress(typed: string): string | null {
  const text = typed.trim();
  const full =
    /^[a-z][a-z0-9+.-]*:/i.test(text) && !/^[^/]+:\d/.test(text) ? text : `https://${text}`;
  return /^https?:\/\/[^\s/?#@]+\.[^\s/?#@.]+(?::\d+)?(?:[/?#]\S*)?$/i.test(full) ? full : null;
}
/** "https://www.example.com/x" → "example.com" */
export const domainOf = (url: string): string =>
  /^https?:\/\/(?:www\.)?([^/?#:]+)/i.exec(url)?.[1].toLowerCase() ?? url;

export const bookmarkInputSchema = z.object({
  url: z
    .string()
    .max(1900, { error: 'This address is too long.' })
    .refine((v) => webAddress(v) !== null, { error: 'Enter a web address, like example.com.' })
    .transform((v) => webAddress(v) as string),
  title: optionalText(300),
  description: optionalText(2000),
  collection_id: z.string().nullable().default(null),
  tags: tagsField,
  notes: optionalText(5000),
});
export type BookmarkInput = z.input<typeof bookmarkInputSchema>;
export type BookmarkData = z.output<typeof bookmarkInputSchema>;

export const collectionInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: 'Give the collection a name.' })
    .max(60, { error: 'Keep the name under 60 characters.' }),
});
