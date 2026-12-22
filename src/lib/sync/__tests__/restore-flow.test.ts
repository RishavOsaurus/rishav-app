import { QueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

import { createTask } from '@/features/plan/data/tasks-repo';
import { taskInputSchema } from '@/features/plan/domain/schema';
import { setAppDb } from '@/lib/db/app-db';
import { migrations } from '@/lib/db/migrations';

import { createCloudFake } from '../../../../jest/cloud-fake';
import { createTestDb } from '../../../../jest/sqlite-node';
import { isLocalEmpty } from '../restore';
import { offerRestoreIfEmpty } from '../restore-flow';
import { uploadPending } from '../uploader';

type Button = { text: string; onPress?: () => void };

async function cloudWithOneTask() {
  const fake = createCloudFake();
  const old = await createTestDb(migrations);
  await createTask(old, taskInputSchema.parse({ title: 'Old task' }));
  await uploadPending(old, fake.cloud);
  return fake;
}

describe('offerRestoreIfEmpty', () => {
  let alert: jest.SpyInstance;
  beforeEach(() => {
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => {
    alert.mockRestore();
    setAppDb(null);
  });

  it('offers the backup on an empty phone and restores when accepted', async () => {
    const fake = await cloudWithOneTask();
    const phone = await createTestDb(migrations);
    setAppDb(phone);

    await offerRestoreIfEmpty(new QueryClient(), fake.cloud);
    expect(alert).toHaveBeenCalledWith(
      'Restore your backup?',
      'Your cloud backup has 1 task. Put them on this phone?',
      expect.any(Array),
    );

    const buttons = alert.mock.calls[0][2] as Button[];
    buttons.find((b) => b.text === 'Restore')!.onPress!();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await isLocalEmpty(phone)).toBe(false);
  });

  it('stays quiet when the phone already has tasks, or the backup is empty', async () => {
    const fake = await cloudWithOneTask();
    const phone = await createTestDb(migrations);
    await createTask(phone, taskInputSchema.parse({ title: 'Mine' }));
    setAppDb(phone);
    await offerRestoreIfEmpty(new QueryClient(), fake.cloud);

    setAppDb(await createTestDb(migrations));
    await offerRestoreIfEmpty(new QueryClient(), createCloudFake().cloud);
    expect(alert).not.toHaveBeenCalled();
  });
});
