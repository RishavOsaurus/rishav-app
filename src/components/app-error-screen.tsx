import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemeProvider } from '@/theme';

import { Button } from './button';
import { ThemedText } from './themed-text';

/**
 * Shown when something fails before the app can start (e.g. the local
 * database can't open, or the Supabase settings in .env are missing). Brings its own ThemeProvider because it replaces the
 * whole root layout. Data stays on the phone; nothing is deleted.
 */
export function AppErrorScreen({ error, retry }: ErrorBoundaryProps) {
  // A failure can happen while the splash screen is still up; never leave it covering this.
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <ThemeProvider>
      <SafeAreaView className="flex-1 bg-canvas">
        <View className="flex-1 justify-center gap-lg px-2xl">
          <ThemedText variant="title">Something went wrong</ThemedText>
          <ThemedText tone="muted">
            The app couldn&apos;t start. Your data is still on this phone. Try again, and if it
            keeps happening, send a screenshot of the details below.
          </ThemedText>
          <ThemedText variant="footnote" tone="faint" selectable>
            {error.message}
          </ThemedText>
          <Button title="Try again" onPress={retry} />
        </View>
      </SafeAreaView>
    </ThemeProvider>
  );
}
