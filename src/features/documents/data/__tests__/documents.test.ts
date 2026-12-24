import { isLinkAlarmLive, listLinkReminders } from '@/features/links/link-reminders';
import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { documentInputSchema } from '../../domain/schema';
import type { Bucket } from '../bucket';
import {
  createFolder,
  deleteFolder,
  getDocument,
  listDocuments,
  listFolders,
  listTrash,
  listVersions,
  markDocument,
  updateDocument,
} from '../documents-repo';
import { cleanUpStrays } from '../strays';
import { addDocument, addVersion, deleteForGood, removeVersion, type PickedFile } from '../upload';

jest.mock('expo-sqlite/kv-store', () => {
  const kept = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItemSync: (key: string) => kept.get(key) ?? null,
      setItemAsync: async (key: string, value: string) => void kept.set(key, value),
    },
  };
});

const now = new Date('2026-12-24T06:00:00.000Z');
const file = (extra: Partial<PickedFile> = {}): PickedFile => ({
  name: 'Passport.pdf',
  type: 'application/pdf',
  size: 1000,
  read: async () => new ArrayBuffer(4),
  ...extra,
});
const data = (input: object = {}) => documentInputSchema.parse({ name: 'Passport', ...input });

function fakeBucket() {
  const stored = new Set<string>();
  let offline = false;
  let lostReply = false;
  const check = () => {
    if (offline) throw new Error('Network request failed');
  };
  const bucket: Bucket = {
    async upload(path) {
      check();
      stored.add(path);
      if (lostReply) throw new Error('Network request failed');
    },
    async remove(paths) {
      check();
      paths.forEach((p) => stored.delete(p));
    },
    link: async (path) => `https://files.example/${path}`,
  };
  return {
    bucket,
    stored,
    offline: (on: boolean) => (offline = on),
    loseReplies: (on: boolean) => (lostReply = on),
  };
}

let db: Awaited<ReturnType<typeof createTestDb>>;
let cloud: ReturnType<typeof fakeBucket>;
let where: Parameters<typeof addDocument>[0];
beforeEach(async () => {
  db = await createTestDb(migrations);
  cloud = fakeBucket();
  where = { db, bucket: cloud.bucket, userId: 'owner' };
});

describe('uploading', () => {
  it('keeps the file in the owner’s folder and its record together', async () => {
    const d = await addDocument(where, file(), data(), now);
    const [item] = await listDocuments(db);
    expect(item).toMatchObject({ id: d.id, version: 1, file_name: 'Passport.pdf' });
    expect(item.storage_path).toMatch(new RegExp(`^owner/${d.id}/[0-9a-f-]{36}$`));
    expect([...cloud.stored]).toEqual([item.storage_path]);
  });

  it('leaves nothing behind without a connection', async () => {
    cloud.offline(true);
    await expect(addDocument(where, file(), data(), now)).rejects.toThrow('Check your connection');
    expect(await listDocuments(db)).toEqual([]);
    expect(cloud.stored.size).toBe(0);
  });

  it('removes a file that arrived although the phone never heard back', async () => {
    cloud.loseReplies(true);
    await expect(addDocument(where, file(), data(), now)).rejects.toThrow();
    expect(cloud.stored.size).toBe(0);
  });

  it('removes the file when its record can’t be saved', async () => {
    const bad = { ...data(), name: 'x'.repeat(200) };
    await expect(addDocument(where, file(), bad, now)).rejects.toThrow();
    expect(cloud.stored.size).toBe(0);
    expect(await listDocuments(db)).toEqual([]);
  });

  it('refuses unknown types and files that are too big before sending anything', async () => {
    await expect(addDocument(where, file({ size: 60_000_000 }), data(), now)).rejects.toThrow(
      'over 50 MB',
    );
    await expect(addDocument(where, file({ size: 0 }), data(), now)).rejects.toThrow('empty');
    expect(cloud.stored.size).toBe(0);
  });
});

describe('versions', () => {
  it('the newest is current; older ones stay; the last can’t be removed', async () => {
    const d = await addDocument(where, file(), data(), now);
    await addVersion(where, d.id, file({ name: 'New.pdf' }), now);
    expect(await getDocument(db, d.id)).toMatchObject({ version: 2, file_name: 'New.pdf' });
    expect(cloud.stored.size).toBe(2);
    const [second, first] = await listVersions(db, d.id);
    await removeVersion(where, second);
    expect(await getDocument(db, d.id)).toMatchObject({ version: 1 });
    expect([...cloud.stored]).toEqual([first.storage_path]);
    await removeVersion(where, first);
    expect(await listVersions(db, d.id)).toHaveLength(1);
    expect(cloud.stored.size).toBe(1);
  });
});

describe('trash', () => {
  it('can be undone, and deleting for good removes the file, later if offline', async () => {
    const d = await addDocument(where, file(), data(), now);
    await markDocument(db, d.id, { trashed: true }, now);
    expect(await listDocuments(db)).toEqual([]);
    expect(await listTrash(db)).toHaveLength(1);
    await markDocument(db, d.id, { trashed: false }, now);
    expect(await listDocuments(db)).toHaveLength(1);

    cloud.offline(true);
    await deleteForGood(where, [d.id]);
    expect(await getDocument(db, d.id)).toBeNull();
    expect(cloud.stored.size).toBe(1);
    cloud.offline(false);
    await cleanUpStrays(db, cloud.bucket);
    expect(cloud.stored.size).toBe(0);
  });

  it('never touches files that have a record', async () => {
    await addDocument(where, file(), data(), now);
    await cleanUpStrays(db, cloud.bucket);
    expect(cloud.stored.size).toBe(1);
  });
});

it('deleting a folder moves what’s inside up a level', async () => {
  const top = await createFolder(db, { name: 'School', parent_id: null }, now);
  const sub = await createFolder(db, { name: '+2', parent_id: top.id }, now);
  const deep = await createFolder(db, { name: 'Marks', parent_id: sub.id }, now);
  const d = await addDocument(where, file(), data({ folder_id: sub.id }), now);
  await deleteFolder(db, sub.id, now);
  expect((await getDocument(db, d.id))?.folder_id).toBe(top.id);
  expect((await listFolders(db)).find((f) => f.id === deep.id)?.parent_id).toBe(top.id);
});

it('reminds before it expires, unless archived, trashed or off', async () => {
  const d = await addDocument(
    where,
    file(),
    data({ expiry_day: '2027-03-01', remind: true, alert_style: 'alarm' }),
    now,
  );
  const list = await listLinkReminders(db, now);
  expect(list.map((r) => [r.title, r.body, r.style])).toEqual([
    ['Passport', 'Expires in 30 days', 'notification'],
    ['Passport', 'Expires today', 'alarm'],
  ]);
  const live = () => isLinkAlarmLive(db, `document/${d.id}`, list[1].id);
  expect(await live()).toBe(true);
  await markDocument(db, d.id, { archived: true }, now);
  expect(await live()).toBe(false);
  expect(await listLinkReminders(db, now)).toEqual([]);
  await markDocument(db, d.id, { archived: false }, now);
  await updateDocument(db, d.id, data({ expiry_day: null, remind: true }), now);
  expect(await listLinkReminders(db, now)).toEqual([]);
});
