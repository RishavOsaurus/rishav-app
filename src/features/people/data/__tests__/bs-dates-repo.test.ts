import { migrations } from '@/lib/db/migrations';
import { restoreFromCloud } from '@/lib/sync/restore';
import { uploadPending } from '@/lib/sync/uploader';

import { createCloudFake } from '../../../../../jest/cloud-fake';
import { createTestDb } from '../../../../../jest/sqlite-node';
import { personInputSchema } from '../../domain/schema';
import { createPerson, getPerson } from '../people-repo';
import { listPersonReminders } from '../person-reminders';
import { listUpcoming } from '../upcoming-repo';

const now = new Date(2026, 11, 16, 10, 0); // Poush 1, 2083
const person = (input: object) => personInputSchema('2026-12-16').parse(input);

describe('a Nepali birthday', () => {
  it('is saved with its calendar, comes round on its BS day, and backs up', async () => {
    const phone = await createTestDb(migrations);
    const p = await createPerson(
      phone,
      person({ name: 'Asha', birthday: { calendar: 'bs', month: 9, day: 10, year: 2050 } }),
      now,
    );
    expect((await getPerson(phone, p.id))?.birthday).toMatchObject({
      calendar: 'bs',
      month: 9,
      day: 10,
      year: 2050,
    });

    const [next] = await listUpcoming(phone, undefined, '2026-12-16');
    expect(next).toMatchObject({ on: '2026-12-25', inDays: 9, years: 33 });

    const reminders = await listPersonReminders(phone, now);
    expect(reminders.map((r) => r.fire_at.slice(0, 10)).sort()).toEqual([
      new Date(2026, 11, 24, 9).toISOString().slice(0, 10),
      new Date(2026, 11, 25, 9).toISOString().slice(0, 10),
    ]);
    expect(reminders.map((r) => r.id).every((id) => id.includes('-2026-12-25-'))).toBe(true);

    const fake = createCloudFake();
    expect((await uploadPending(phone, fake.cloud)).failed).toBeNull();
    const newPhone = await createTestDb(migrations);
    await restoreFromCloud(newPhone, fake.cloud);
    expect(await newPhone.all('SELECT * FROM important_dates')).toEqual(
      await phone.all('SELECT * FROM important_dates'),
    );
  });
});
