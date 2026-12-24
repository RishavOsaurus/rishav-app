import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { noteInputSchema } from '../../domain/schema';
import { createNote, getNote, tickNote } from '../vault-repo';

it('keeps both ticks when two are tapped at once', async () => {
  const db = await createTestDb(migrations);
  const note = await createNote(
    db,
    noteInputSchema.parse({
      title: '',
      body: '- [ ] milk\n- [ ] rice',
      collection_id: null,
      tags: '',
      note_ids: [],
    }),
  );
  await Promise.all([tickNote(db, note.id, 0), tickNote(db, note.id, 1)]);
  expect((await getNote(db, note.id))?.body).toBe('- [x] milk\n- [x] rice');
});
