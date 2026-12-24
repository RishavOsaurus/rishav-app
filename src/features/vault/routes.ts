import type { Href } from 'expo-router';

import type { CollectionKind, JournalKind } from './domain/types';

// Typed routes don't list folder routes; the screen tests prove these links work.
const href = (pathname: string, params?: Record<string, string | undefined>) =>
  ({ pathname, params }) as unknown as Href;

export const newNoteHref = (collectionId?: string) => href('/note/new', { collectionId });
export const noteHref = (id: string) => href('/note/[id]', { id });
export const noteEditHref = (id: string) => href('/note/[id]/edit', { id });
/** Write about a day, or look back on the month or year that starts on `day`. */
export const newEntryHref = (to: { kind?: JournalKind; day?: string } = {}) =>
  href('/journal/new', to);
export const entryHref = (id: string) => href('/journal/[id]', { id });
export const entryEditHref = (id: string) => href('/journal/[id]/edit', { id });
export const newMemoryHref = href('/memory/new');
export const memoryHref = (id: string) => href('/memory/[id]', { id });
export const memoryEditHref = (id: string) => href('/memory/[id]/edit', { id });
export const newBookmarkHref = href('/bookmark/new');
export const bookmarkHref = (id: string) => href('/bookmark/[id]', { id });
export const bookmarkEditHref = (id: string) => href('/bookmark/[id]/edit', { id });
/** Name a new collection, or change one when `id` is given. */
export const collectionHref = (kind: CollectionKind, id?: string) =>
  href('/collection', { kind, id });
