import type { CalendarKind } from '@/lib/calendar/preference';

type Row = { id: string; created_at: string; updated_at: string; deleted_at: string | null };

export type CollectionKind = 'notes' | 'bookmarks';
export type CollectionRow = Row & { kind: CollectionKind; name: string };

export type NoteRow = Row & {
  /** May be empty; `noteTitle` then uses the first line. */
  title: string;
  /** Markdown. */
  body: string;
  collection_id: string | null;
  /** JSON lists. */
  tags: string | null;
  note_ids: string | null;
  favourite: 0 | 1;
  pinned: 0 | 1;
  archived_at: string | null;
};

export type JournalKind = 'day' | 'custom' | 'month' | 'year';
export type JournalRow = Row & {
  /** One 'day' entry a day, others that day are 'custom'; 'month' and 'year' look back. */
  kind: JournalKind;
  /** Which calendar a month or year entry's period is in. */
  calendar: CalendarKind;
  /** The day; for a month or year, its first day. */
  day: string;
  title: string | null;
  body: string;
  /** 1 (awful) to 5 (great). */
  mood: number | null;
  tags: string | null;
};

export type MemoryRow = Row & {
  title: string;
  description: string | null;
  day: string;
  location: string | null;
  person_ids: string | null;
  document_ids: string | null;
  note_ids: string | null;
  tags: string | null;
};

export type BookmarkRow = Row & {
  url: string;
  title: string | null;
  description: string | null;
  collection_id: string | null;
  tags: string | null;
  notes: string | null;
};
