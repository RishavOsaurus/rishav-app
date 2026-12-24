import { useState } from 'react';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { tryOrTell } from '@/lib/confirm';
import { getAppDb } from '@/lib/db/app-db';
import { shareTemporary } from '@/lib/share-file';
import { todayLocal } from '@/lib/time';

import { exportEverything, exportTransactions } from './export-data';

type Kind = 'all' | 'money';

/** A copy of everything to keep outside the app. */
export function ExportSection() {
  const [busy, setBusy] = useState<Kind | null>(null);
  const run = (kind: Kind) =>
    void tryOrTell(async () => {
      setBusy(kind);
      try {
        const db = getAppDb();
        const day = todayLocal();
        if (kind === 'all') {
          const text = await exportEverything(db);
          await shareTemporary(`Rishav App ${day}.json`, 'application/json', (f) => f.write(text));
        } else {
          const text = await exportTransactions(db);
          await shareTemporary(`Transactions ${day}.csv`, 'text/csv', (f) => f.write(text));
        }
      } finally {
        setBusy(null);
      }
    });
  return (
    <Card className="gap-md">
      <ThemedText variant="subhead" tone="muted">
        The file isn’t locked: anyone who gets it can read it. Document files aren’t included; save
        those from each document.
      </ThemedText>
      <Button
        title="Export everything"
        variant="secondary"
        loading={busy === 'all'}
        disabled={busy !== null}
        onPress={() => run('all')}
      />
      <Button
        title="Export transactions for Excel"
        variant="ghost"
        loading={busy === 'money'}
        disabled={busy !== null}
        onPress={() => run('money')}
      />
    </Card>
  );
}
