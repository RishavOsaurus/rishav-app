import { z } from 'zod';

const list = z.array(z.string());

/** Reads a stored JSON list of words or ids; anything malformed is an empty list. */
export function readList(json: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = list.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export const writeList = (items: readonly string[]): string | null =>
  items.length > 0 ? JSON.stringify(items) : null;

/** "Trip, #food, trip" → ["Trip", "food"]: no doubles, whatever the capitals. */
export function splitTags(typed: string): string[] {
  const seen = new Map<string, string>();
  for (const part of typed.split(',')) {
    const tag = part.trim().replace(/^#+/, '').trim();
    if (tag && !seen.has(tag.toLocaleLowerCase())) seen.set(tag.toLocaleLowerCase(), tag);
  }
  return [...seen.values()];
}

export const tagsText = (json: string | null): string => readList(json).join(', ');

/** Tags typed with commas between them, stored as a JSON list. */
export const tagsField = z
  .string()
  .default('')
  .transform(splitTags)
  .refine((tags) => tags.length <= 20, { error: 'Use at most 20 tags.' })
  .refine((tags) => tags.every((t) => t.length <= 40), {
    error: 'Keep each tag under 40 characters.',
  })
  .transform(writeList);
