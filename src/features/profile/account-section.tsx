import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { signOut, useSignedInEmail } from '@/features/auth';

export function AccountSection() {
  const email = useSignedInEmail();
  const [signingOut, setSigningOut] = useState(false);

  const confirmSignOut = () =>
    Alert.alert('Sign out?', "You'll need your email and password to sign back in.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          try {
            await signOut(); // the app switches to the sign-in screen on its own
          } catch {
            setSigningOut(false);
            Alert.alert("Couldn't sign out", 'Try again in a moment.');
          }
        },
      },
    ]);

  return (
    <Card className="gap-lg">
      <View className="gap-xs">
        <ThemedText variant="subhead" tone="muted">
          Signed in as
        </ThemedText>
        <ThemedText weight="semibold" selectable>
          {email ?? 'Unknown account'}
        </ThemedText>
      </View>
      <Button title="Sign out" variant="outline" loading={signingOut} onPress={confirmSignOut} />
    </Card>
  );
}
