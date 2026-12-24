import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { tryOrTell } from '@/lib/confirm';

import { pick, type Picked } from '../data/pick';

/** Choose a file, choose a photo, or take one. */
export function PickButtons({
  onPicked,
  busy = false,
}: {
  onPicked: (file: Picked) => Promise<void> | void;
  busy?: boolean;
}) {
  const [opening, setOpening] = useState(false);
  const from = (source: Parameters<typeof pick>[0]) => () =>
    void tryOrTell(async () => {
      setOpening(true);
      try {
        const file = await pick(source);
        if (file) await onPicked(file);
      } finally {
        setOpening(false);
      }
    });
  const disabled = opening || busy;
  return (
    <View className="gap-sm">
      <Button title="Choose a file" loading={busy} disabled={disabled} onPress={from('file')} />
      <Button
        title="Choose a photo"
        variant="outline"
        disabled={disabled}
        onPress={from('photo')}
      />
      <Button title="Take a photo" variant="outline" disabled={disabled} onPress={from('camera')} />
    </View>
  );
}
