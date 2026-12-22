import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { backUp, refreshPending } from '@/lib/sync/backup-engine';
import { useBackupStatus } from '@/lib/sync/backup-status';
import { runRestore } from '@/lib/sync/restore-flow';

import { backupMessage } from './backup-message';

/** Cloud backup status and a "Back up now" button. */
export function BackupSection() {
  const status = useBackupStatus();
  const queryClient = useQueryClient();
  const message = backupMessage(status);

  useEffect(() => {
    refreshPending().catch(() => {});
  }, []);

  return (
    <Card className="gap-md">
      <ThemedText tone="muted" variant="subhead">
        Your tasks and projects live on this phone and are copied to your private cloud space, so a
        new phone can get them back.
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
        title="Restore from backup"
        variant="ghost"
        onPress={() =>
          Alert.alert(
            'Restore from backup?',
            'Brings back anything from your cloud backup that isn’t on this phone. Anything newer on this phone is kept.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Restore', onPress: () => void runRestore(queryClient) },
            ],
          )
        }
      />
    </Card>
  );
}
