import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { tryOrTell } from '@/lib/confirm';
import { backUp, refreshPending } from '@/lib/sync/backup-engine';
import { useBackupStatus } from '@/lib/sync/backup-status';

import { backupMessage } from './backup-message';
import { syncNow } from './sync-now';

/** Cloud backup status and a "Back up now" button. */
export function BackupSection() {
  const status = useBackupStatus();
  const queryClient = useQueryClient();
  const message = backupMessage(status);

  useEffect(() => {
    refreshPending().catch(() => {});
  }, []);

  const [syncing, setSyncing] = useState(false);
  const sync = () =>
    void tryOrTell(async () => {
      setSyncing(true);
      try {
        await syncNow(queryClient);
      } finally {
        setSyncing(false);
      }
    });

  return (
    <Card className="gap-md">
      <ThemedText tone="muted" variant="subhead">
        Everything you add lives on this phone and is copied to your private cloud space, so a new
        phone can get them back.
      </ThemedText>
      <View accessible accessibilityLiveRegion="polite">
        <ThemedText tone={message.tone} weight="medium">
          {message.text}
        </ThemedText>
      </View>
      <Button
        title="Back up now"
        variant="secondary"
        loading={status.state === 'uploading'}
        onPress={() => backUp({ force: true }).catch(() => {})}
      />
      <Button
        title="Sync now"
        variant="ghost"
        loading={syncing}
        disabled={syncing || status.state === 'uploading'}
        accessibilityHint="Sends what's waiting and fetches anything newer from the cloud"
        onPress={sync}
      />
      <ThemedText variant="footnote" tone="muted" className="px-xs">
        Changes back up by themselves. Sync now also brings back anything this phone is missing. The
        newest change always wins.
      </ThemedText>
    </Card>
  );
}
