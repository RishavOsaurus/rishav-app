import type { Db } from '@/lib/db/database';
import type { CalendarKind } from '@/lib/calendar/preference';
import { changeRow, deleteRow, insertRow } from '@/lib/db/rows';
import { readList } from '@/lib/tags';
import { nowIso, type LocalDate } from '@/lib/time';

import { toggleCheck } from '../domain/markdown';
import type { BookmarkData, JournalData, MemoryData, NoteData } from '../domain/schema';
import type {
  BookmarkRow,
  CollectionKind,
  CollectionRow,
  JournalKind,
  JournalRow,
  MemoryRow,
  NoteRow,
} from '../domain/types';

type InCollection = { collection_name: string | null };
export type NoteItem = NoteRow & InCollection;
export type BookmarkItem = BookmarkRow & InCollection;

const withCollection = (table: 'notes' | 'bookmarks') => `
  SELECT x.*, c.name AS collection_name
  FROM ${table} x LEFT JOIN collections c ON c.id = x.collection_id AND c.deleted_at IS NULL
  WHERE x.deleted_at IS NULL`;

/** Pinned first, then the latest changed; archived ones too. */
export const listNotes = (db: Db): Promise<NoteItem[]> =>
  db.all<NoteItem>(`${withCollection('notes')} ORDER BY x.pinned DESC, x.updated_at DESC, x.id`);
export const getNote = (db: Db, id: string): Promise<NoteItem | null> =>
  db.get<NoteItem>(`${withCollection('notes')} AND x.id = ?`, [id]);
export const createNote = (db: Db, data: NoteData, now = new Date()) =>
  db.transaction((tx) =>
    insertRow<NoteRow>(tx, 'notes', { ...data, favourite: 0, pinned: 0, archived_at: null }, now),
  );
export const updateNote = (db: Db, id: string, data: NoteData, now = new Date()) =>
  db.transaction((tx) => changeRow<NoteRow>(tx, 'notes', id, data, now));
/** Ticks a checkbox from the reading page. Reads the text first, so quick taps can't undo each other. */
export const tickNote = (db: Db, id: string, line: number, now = new Date()) =>
  db.transaction(async (tx) => {
    const note = await getNote(tx, id);
    if (!note) return null;
    return changeRow<NoteRow>(tx, 'notes', id, { body: toggleCheck(note.body, line) }, now);
  });
type NoteMark = { favourite?: boolean; pinned?: boolean; archived?: boolean };
export const markNote = (db: Db, id: string, mark: NoteMark, now = new Date()) =>
  db.transaction((tx) =>
    changeRow<NoteRow>(
      tx,
      'notes',
      id,
      {
        ...(mark.favourite === undefined ? {} : { favourite: mark.favourite ? 1 : 0 }),
        ...(mark.pinned === undefined ? {} : { pinned: mark.pinned ? 1 : 0 }),
        ...(mark.archived === undefined ? {} : { archived_at: mark.archived ? nowIso(now) : null }),
      },
      now,
    ),
  );
export const deleteNote = (db: Db, id: string, now = new Date()) =>
  db.transaction((tx) => deleteRow(tx, 'notes', id, now));

/** Notes linked from this one, and notes that link to it. */
export function relatedNotes(note: NoteRow, all: readonly NoteItem[]): NoteItem[] {
  const mine = readList(note.note_ids);
  return all.filter(
    (n) => n.id !== note.id && (mine.includes(n.id) || readList(n.note_ids).includes(note.id)),
  );
}

/** The newest day first; on one day, the latest written first. */
export const listJournal = (db: Db): Promise<JournalRow[]> =>
  db.all<JournalRow>(
    'SELECT * FROM journal_entries WHERE deleted_at IS NULL ORDER BY day DESC, created_at DESC, id',
  );
export const getJournalEntry = (db: Db, id: string): Promise<JournalRow | null> =>
  db.get<JournalRow>('SELECT * FROM journal_entries WHERE id = ? AND deleted_at IS NULL', [id]);
const dayTaken = (tx: Db, day: LocalDate, except: string) =>
  tx.get(
    `SELECT 1 AS x FROM journal_entries
     WHERE kind = 'day' AND day = ? AND id <> ? AND deleted_at IS NULL`,
    [day, except],
  );
/** A day has one daily entry; another for the same day is an extra one. */
const kindFor = async (tx: Db, kind: JournalKind, day: LocalDate, id = ''): Promise<JournalKind> =>
  kind === 'month' || kind === 'year' ? kind : (await dayTaken(tx, day, id)) ? 'custom' : 'day';

export const createJournalEntry = (
  db: Db,
  entry: { kind: JournalKind; calendar: CalendarKind },
  data: JournalData,
  now = new Date(),
) =>
  db.transaction(async (tx) => {
    const kind = await kindFor(tx, entry.kind, data.day);
    const row = { ...data, calendar: entry.calendar, kind };
    return insertRow<JournalRow>(tx, 'journal_entries', row, now);
  });
export const updateJournalEntry = (db: Db, id: string, data: JournalData, now = new Date()) =>
  db.transaction(async (tx) => {
    const old = await getJournalEntry(tx, id);
    if (!old) return null;
    const kind = await kindFor(tx, old.kind, data.day, id);
    return changeRow<JournalRow>(tx, 'journal_entries', id, { ...data, kind }, now);
  });
export const deleteJournalEntry = (db: Db, id: string, now = new Date()) =>
  db.transaction((tx) => deleteRow(tx, 'journal_entries', id, now));

export const listMemories = (db: Db): Promise<MemoryRow[]> =>
  db.all<MemoryRow>(
    'SELECT * FROM memories WHERE deleted_at IS NULL ORDER BY day DESC, created_at DESC, id',
  );
export const getMemory = (db: Db, id: string): Promise<MemoryRow | null> =>
  db.get<MemoryRow>('SELECT * FROM memories WHERE id = ? AND deleted_at IS NULL', [id]);
export const createMemory = (db: Db, data: MemoryData, now = new Date()) =>
  db.transaction((tx) => insertRow<MemoryRow>(tx, 'memories', data, now));
export const updateMemory = (db: Db, id: string, data: MemoryData, now = new Date()) =>
  db.transaction((tx) => changeRow<MemoryRow>(tx, 'memories', id, data, now));
export const deleteMemory = (db: Db, id: string, now = new Date()) =>
  db.transaction((tx) => deleteRow(tx, 'memories', id, now));

export const listBookmarks = (db: Db): Promise<BookmarkItem[]> =>
  db.all<BookmarkItem>(`${withCollection('bookmarks')} ORDER BY x.created_at DESC, x.id`);
export const getBookmark = (db: Db, id: string): Promise<BookmarkItem | null> =>
  db.get<BookmarkItem>(`${withCollection('bookmarks')} AND x.id = ?`, [id]);
export const createBookmark = (db: Db, data: BookmarkData, now = new Date()) =>
  db.transaction((tx) => insertRow<BookmarkRow>(tx, 'bookmarks', data, now));
export const updateBookmark = (db: Db, id: string, data: BookmarkData, now = new Date()) =>
  db.transaction((tx) => changeRow<BookmarkRow>(tx, 'bookmarks', id, data, now));
export const deleteBookmark = (db: Db, id: string, now = new Date()) =>
  db.transaction((tx) => deleteRow(tx, 'bookmarks', id, now));

export const listCollections = (db: Db, kind: CollectionKind): Promise<CollectionRow[]> =>
  db.all<CollectionRow>(
    'SELECT * FROM collections WHERE kind = ? AND deleted_at IS NULL ORDER BY name COLLATE NOCASE, id',
    [kind],
  );
export const createCollection = (db: Db, kind: CollectionKind, name: string, now = new Date()) =>
  db.transaction((tx) => insertRow<CollectionRow>(tx, 'collections', { kind, name }, now));
export const renameCollection = (db: Db, id: string, name: string, now = new Date()) =>
  db.transaction((tx) => changeRow<CollectionRow>(tx, 'collections', id, { name }, now));
/** What was in it stays, outside any collection. */
export const deleteCollection = (db: Db, { id, kind }: CollectionRow, now = new Date()) =>
  db.transaction(async (tx) => {
    const rows = await tx.all<{ id: string }>(
      `SELECT id FROM ${kind} WHERE collection_id = ? AND deleted_at IS NULL`,
      [id],
    );
    for (const row of rows) await changeRow(tx, kind, row.id, { collection_id: null }, now);
    await deleteRow(tx, 'collections', id, now);
  });
