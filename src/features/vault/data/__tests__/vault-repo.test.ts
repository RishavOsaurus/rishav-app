import { migrations } from '@/lib/db/migrations';
import { restoreFromCloud } from '@/lib/sync/restore';
import { uploadPending } from '@/lib/sync/uploader';

import { createCloudFake } from '../../../../../jest/cloud-fake';
import { createTestDb } from '../../../../../jest/sqlite-node';
import {
  bookmarkInputSchema,
  journalInputSchema,
  memoryInputSchema,
  noteInputSchema,
} from '../../domain/schema';
import {
  createBookmark,
  createCollection,
  createJournalEntry,
  createMemory,
  createNote,
  deleteCollection,
  getNote,
  listBookmarks,
  listCollections,
  listJournal,
  listMemories,
  listNotes,
  markNote,
  relatedNotes,
  updateJournalEntry,
} from '../vault-repo';

const TODAY = '2026-12-24';
const now = new Date('2026-12-24T06:00:00.000Z');
const later = new Date('2026-12-24T07:00:00.000Z');
const note = (input: object) => noteInputSchema.parse({ title: '', body: '', ...input });
const entry = (input: object) =>
  journalInputSchema(TODAY).parse({ day: TODAY, body: 'x', ...input });

let db: Awaited<ReturnType<typeof createTestDb>>;
beforeEach(async () => {
  db = await createTestDb(migrations);
});

it('orders notes: pinned first, then the latest', async () => {
  const a = await createNote(db, note({ title: 'a' }), now);
  await createNote(db, note({ title: 'b' }), later);
  expect((await listNotes(db)).map((n) => n.title)).toEqual(['b', 'a']);
  await markNote(db, a.id, { pinned: true, favourite: true }, now);
  expect(await listNotes(db)).toMatchObject([{ title: 'a', favourite: 1 }, { title: 'b' }]);
});

it('shows a link between two notes on both', async () => {
  const a = await createNote(db, note({ title: 'a' }), now);
  const b = await createNote(db, note({ title: 'b', note_ids: [a.id] }), now);
  const all = await listNotes(db);
  expect(relatedNotes(a, all).map((n) => n.id)).toEqual([b.id]);
  expect(relatedNotes(b, all).map((n) => n.id)).toEqual([a.id]);
});

it('keeps notes when their collection is deleted', async () => {
  const c = await createCollection(db, 'notes', 'Ideas', now);
  const n = await createNote(db, note({ title: 'a', collection_id: c.id }), now);
  expect((await getNote(db, n.id))?.collection_name).toBe('Ideas');
  await deleteCollection(db, c, now);
  expect(await getNote(db, n.id)).toMatchObject({ collection_id: null, collection_name: null });
  expect(await listCollections(db, 'notes')).toEqual([]);
});

it('has one daily entry a day, and extra ones beside it', async () => {
  const day = { kind: 'day', calendar: 'ad' } as const;
  await createJournalEntry(db, day, entry({}), now);
  const extra = await createJournalEntry(db, day, entry({ body: 'more' }), now);
  expect(extra.kind).toBe('custom');
  // Moved to a free day, it's that day's entry.
  const moved = await updateJournalEntry(db, extra.id, entry({ day: '2026-12-20' }), now);
  expect(moved?.kind).toBe('day');
  const month = await createJournalEntry(
    db,
    { kind: 'month', calendar: 'bs' },
    entry({ day: '2026-12-16' }),
    now,
  );
  expect(month).toMatchObject({ kind: 'month', calendar: 'bs' });
});

it('is all backed up and restored', async () => {
  const fake = createCloudFake();
  const c = await createCollection(db, 'bookmarks', 'Read later', now);
  const n = await createNote(db, note({ title: 'Trek', tags: 'pokhara' }), now);
  await createBookmark(db, bookmarkInputSchema.parse({ url: 'x.np', collection_id: c.id }), now);
  await createJournalEntry(db, { kind: 'day', calendar: 'ad' }, entry({ mood: 4 }), now);
  const memory = { title: 'Annapurna', day: '2020-10-01', note_ids: [n.id] };
  await createMemory(db, memoryInputSchema(TODAY).parse(memory), now);
  expect((await uploadPending(db, fake.cloud)).failed).toBeNull();
  const other = await createTestDb(migrations);
  await restoreFromCloud(other, fake.cloud);
  expect(await listNotes(other)).toEqual(await listNotes(db));
  expect(await listBookmarks(other)).toEqual(await listBookmarks(db));
  expect(await listJournal(other)).toEqual(await listJournal(db));
  expect(await listMemories(other)).toEqual(await listMemories(db));
});
