import { usePlanQuery } from '@/features/plan/hooks/use-plan';

import {
  getBookmark,
  getJournalEntry,
  getMemory,
  getNote,
  listBookmarks,
  listCollections,
  listJournal,
  listMemories,
  listNotes,
} from '../data/vault-repo';
import type { CollectionKind } from '../domain/types';

// Under ['plan', …] like everything else, so every write refreshes them.
export const useNotes = () => usePlanQuery(['vault', 'notes'], listNotes);
export const useNote = (id: string) => usePlanQuery(['vault', 'note', id], (db) => getNote(db, id));
export const useJournal = () => usePlanQuery(['vault', 'journal'], listJournal);
export const useJournalEntry = (id: string) =>
  usePlanQuery(['vault', 'entry', id], (db) => getJournalEntry(db, id));
export const useMemories = () => usePlanQuery(['vault', 'memories'], listMemories);
export const useMemory = (id: string) =>
  usePlanQuery(['vault', 'memory', id], (db) => getMemory(db, id));
export const useBookmarks = () => usePlanQuery(['vault', 'bookmarks'], listBookmarks);
export const useBookmark = (id: string) =>
  usePlanQuery(['vault', 'bookmark', id], (db) => getBookmark(db, id));
export const useCollections = (kind: CollectionKind) =>
  usePlanQuery(['vault', 'collections', kind], (db) => listCollections(db, kind));
