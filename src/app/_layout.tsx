import '@/global.css';

import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { useFonts } from 'expo-font';
import { Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { AppErrorScreen } from '@/components/app-error-screen';
import { AppLock } from '@/features/app-lock';
import { AuthProvider, useAuthStatus } from '@/features/auth';
import { RemindersRuntime } from '@/features/plan/reminders-runtime';
import { DatabaseProvider } from '@/lib/db';
import { createQueryClient } from '@/lib/query-client';
import { BackupRuntime } from '@/lib/sync/backup-runtime';
import { RestoreOffer } from '@/lib/sync/restore-offer';
import { fontFamily, navigationThemeFor, ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

// Expo Router shows this if anything below the root layout fails to start.
export { AppErrorScreen as ErrorBoundary };

function ThemedNavigator() {
  const { scheme, colors } = useTheme();
  const status = useAuthStatus();

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync();
  }, [status]);

  // The splash screen stays up for the moment it takes to read the saved session,
  // so the sign-in screen never flashes for someone who is already signed in.
  if (status === 'loading') return null;
  const signedIn = status === 'signed-in';

  return (
    <NavigationThemeProvider value={navigationThemeFor(scheme, colors)}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {signedIn ? (
        <>
          <RemindersRuntime />
          <BackupRuntime />
          <RestoreOffer />
        </>
      ) : null}
      <AppLock enabled={signedIn}>
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerTitleStyle: { fontFamily: fontFamily.semibold },
            headerBackButtonDisplayMode: 'minimal',
          }}
        >
          {/* Signed in: the app. Signed out: only the sign-in screen exists. */}
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="profile" options={{ title: 'Profile' }} />
            <Stack.Screen name="task/new" options={{ title: 'New task', presentation: 'modal' }} />
            <Stack.Screen name="task/[id]/index" options={{ title: '' }} />
            <Stack.Screen
              name="task/[id]/edit"
              options={{ title: 'Edit task', presentation: 'modal' }}
            />
            <Stack.Screen name="plan/completed" options={{ title: 'Completed' }} />
            <Stack.Screen name="plan/search" options={{ title: 'Search' }} />
            <Stack.Screen
              name="project/new"
              options={{ title: 'New project', presentation: 'modal' }}
            />
            <Stack.Screen name="project/[id]" options={{ title: 'Project' }} />
            <Stack.Screen
              name="habit/new"
              options={{ title: 'New habit', presentation: 'modal' }}
            />
            <Stack.Screen name="habit/[id]/index" options={{ title: '' }} />
            <Stack.Screen
              name="habit/[id]/edit"
              options={{ title: 'Edit habit', presentation: 'modal' }}
            />
            <Stack.Screen name="goal/new" options={{ title: 'New goal', presentation: 'modal' }} />
            <Stack.Screen name="goal/[id]/index" options={{ title: '' }} />
            <Stack.Screen
              name="goal/[id]/edit"
              options={{ title: 'Edit goal', presentation: 'modal' }}
            />
            <Stack.Screen
              name="resolution/new"
              options={{ title: 'New resolution', presentation: 'modal' }}
            />
            <Stack.Screen name="resolution/[id]/index" options={{ title: '' }} />
            <Stack.Screen
              name="resolution/[id]/edit"
              options={{ title: 'Edit resolution', presentation: 'modal' }}
            />
            <Stack.Screen name="plan/goals-history" options={{ title: 'Finished goals' }} />
            <Stack.Screen name="plan/year-review" options={{ title: 'Year in review' }} />
            <Stack.Screen name="people" options={{ title: 'People' }} />
            <Stack.Screen
              name="person/new"
              options={{ title: 'New person', presentation: 'modal' }}
            />
            <Stack.Screen name="person/[id]/index" options={{ title: '' }} />
            <Stack.Screen
              name="person/[id]/edit"
              options={{ title: 'Edit person', presentation: 'modal' }}
            />
            <Stack.Screen
              name="person/[id]/date"
              options={{ title: 'New date', presentation: 'modal' }}
            />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          </Stack.Protected>
        </Stack>
      </AppLock>
    </NavigationThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    [fontFamily.regular]: PlusJakartaSans_400Regular,
    [fontFamily.medium]: PlusJakartaSans_500Medium,
    [fontFamily.semibold]: PlusJakartaSans_600SemiBold,
    [fontFamily.bold]: PlusJakartaSans_700Bold,
  });
  const ready = fontsLoaded || !!fontError;
  const [queryClient] = useState(createQueryClient);

  useEffect(() => {
    if (fontError) console.warn('Fonts failed to load; using the system font.', fontError);
  }, [fontError]);

  // Hold on the splash screen for the moment the fonts take, so text never jumps.
  if (!ready) return null;

  return (
    <ThemeProvider>
      <DatabaseProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ThemedNavigator />
          </AuthProvider>
        </QueryClientProvider>
      </DatabaseProvider>
    </ThemeProvider>
  );
}
