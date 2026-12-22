import { migrations } from '@/lib/db/migrations';
import { pendingCount } from '@/lib/sync/outbox';
import { isLocalEmpty, peopleCount, restoreFromCloud } from '@/lib/sync/restore';
import { uploadPending } from '@/lib/sync/uploader';

import { createCloudFake } from '../../../../../jest/cloud-fake';
import { createTestDb } from '../../../../../jest/sqlite-node';
import { dateInputSchema, personInputSchema } from '../../domain/schema';
import { addDate, deleteDate, listDates, setDateRemind } from '../dates-repo';
import {
  createPerson,
  deletePerson,
  getPerson,
  listPeople,
  setLastContact,
  updatePerson,
} from '../people-repo';
import { hasPeople, listUpcoming } from '../upcoming-repo';

const now = new Date(2026, 11, 16, 10, 0);
const person = (input: object) => personInputSchema('2026-12-16').parse(input);
const anniversary = dateInputSchema.parse({
  kind: 'anniversary',
  date: { month: 12, day: 20, year: 2001 },
});

describe('people repository', () => {
  it('keeps one birthday per person, added, changed and removed with the form', async () => {
    const db = await createTestDb(migrations);
    const p = await createPerson(
      db,
      person({ name: 'Sita', birthday: { month: 3, day: 14, year: 1996 } }),
      now,
    );
    expect((await getPerson(db, p.id))?.birthday).toMatchObject({
      month: 3,
      day: 14,
      year: 1996,
      kind: 'birthday',
    });

    await updatePerson(db, p.id, person({ name: 'Sita', birthday: { month: 3, day: 15 } }), now);
    await updatePerson(db, p.id, person({ name: 'Sita', birthday: { month: 3, day: 15 } }), now);
    const live = await db.all(
      "SELECT * FROM important_dates WHERE kind = 'birthday' AND deleted_at IS NULL",
    );
    expect(live).toHaveLength(1);
    expect(live[0]).toMatchObject({ day: 15, year: null });

    await updatePerson(db, p.id, person({ name: 'Sita' }), now);
    expect((await getPerson(db, p.id))?.birthday).toBeNull();
    await updatePerson(db, p.id, person({ name: 'Sita', birthday: { month: 1, day: 2 } }), now);
    expect((await getPerson(db, p.id))?.birthday).toMatchObject({ month: 1, day: 2 });
  });

  it('lists A to Z ignoring case, and deleting a person deletes their dates', async () => {
    const db = await createTestDb(migrations);
    expect(await hasPeople(db)).toBe(false);
    await createPerson(db, person({ name: 'zara' }), now);
    const a = await createPerson(
      db,
      person({ name: 'Asha', birthday: { month: 12, day: 18 } }),
      now,
    );
    await addDate(db, a.id, anniversary, now);
    expect((await listPeople(db)).map((p) => p.name)).toEqual(['Asha', 'zara']);
    expect(await listUpcoming(db, 30, '2026-12-16')).toHaveLength(2);

    await deletePerson(db, a.id, now);
    expect((await listPeople(db)).map((p) => p.name)).toEqual(['zara']);
    expect(await db.all('SELECT * FROM important_dates WHERE deleted_at IS NULL')).toEqual([]);
    expect(await listUpcoming(db, undefined, '2026-12-16')).toEqual([]);
  });

  it('keeps last in touch today or earlier', async () => {
    const db = await createTestDb(migrations);
    const p = await createPerson(db, person({ name: 'Mum' }), now);
    await setLastContact(db, p.id, '2026-12-16', now);
    expect((await getPerson(db, p.id))?.last_contact).toBe('2026-12-16');
    await expect(setLastContact(db, p.id, '2026-12-17', now)).rejects.toThrow('hasn’t happened');
  });

  it('adds, switches off and deletes other dates', async () => {
    const db = await createTestDb(migrations);
    const p = await createPerson(db, person({ name: 'Mum', birthday: { month: 5, day: 1 } }), now);
    const d = await addDate(db, p.id, anniversary, now);
    expect(await listDates(db, p.id)).toHaveLength(1); // the birthday isn't listed here
    await setDateRemind(db, d.id, false, now);
    expect((await listDates(db, p.id))[0].remind).toBe(0);
    await deleteDate(db, d.id, now);
    expect(await listDates(db, p.id)).toEqual([]);
  });

  it('backs up people before their dates and restores them', async () => {
    const phone = await createTestDb(migrations);
    const fake = createCloudFake();
    const p = await createPerson(
      phone,
      person({ name: 'Sita', phone: '+977 1', birthday: { month: 3, day: 14 } }),
      now,
    );
    await addDate(phone, p.id, anniversary, now);
    await setLastContact(phone, p.id, '2026-12-15', now);

    expect((await uploadPending(phone, fake.cloud)).failed).toBeNull();
    expect(await pendingCount(phone)).toBe(0);
    expect(await peopleCount(fake.cloud)).toBe(1);

    const newPhone = await createTestDb(migrations);
    expect(await isLocalEmpty(newPhone)).toBe(true);
    expect(await restoreFromCloud(newPhone, fake.cloud)).toBe(3);
    for (const table of ['people', 'important_dates']) {
      expect(await newPhone.all(`SELECT * FROM ${table} ORDER BY id`)).toEqual(
        await phone.all(`SELECT * FROM ${table} ORDER BY id`),
      );
    }
  });
});
