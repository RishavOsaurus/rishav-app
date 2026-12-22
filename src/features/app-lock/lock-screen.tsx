import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

export type LockScreenMode =
  /** Locked: shows the Unlock button and any message. */
  | 'locked'
  /** The phone has no Face ID or passcode: explain, then let the owner in. */
  | 'unavailable'
  /** Just a cover (app switcher, Control Center): nothing to press. */
  | 'cover';

type LockScreenProps = {
  mode: LockScreenMode;
  busy?: boolean;
  message?: string | null;
  onUnlock?: () => void;
  onContinue?: () => void;
};

/** Covers the whole app. Drawn above everything, so nothing personal shows through. */
export function LockScreen({ mode, busy, message, onUnlock, onContinue }: LockScreenProps) {
  const { colors } = useTheme();
  const unavailable = mode === 'unavailable';

  return (
    <SafeAreaView className="absolute inset-0 bg-canvas" accessibilityViewIsModal testID="app-lock">
      <View className="flex-1 items-center justify-center gap-2xl px-2xl">
        <View
          className="h-[72px] w-[72px] items-center justify-center rounded-full border border-rim bg-raised"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <Icon name="vault" color={colors['accent-ink']} size={28} />
        </View>

        <View className="max-w-[320px] items-center gap-sm">
          <ThemedText variant="title" className="text-center">
            {unavailable ? 'App lock is off' : 'The Rishav App is locked'}
          </ThemedText>
          {mode !== 'cover' ? (
            <ThemedText variant="callout" tone="muted" className="text-center">
              {unavailable
                ? "This phone has no Face ID, fingerprint or passcode set up, so the app can't lock itself. Set a passcode in your phone's Settings to turn the lock on."
                : 'Unlock with Face ID or your passcode.'}
            </ThemedText>
          ) : null}
          {message && mode === 'locked' ? (
            <ThemedText
              variant="callout"
              tone="danger"
              className="text-center"
              accessibilityRole="alert"
              accessibilityLiveRegion="assertive"
            >
              {message}
            </ThemedText>
          ) : null}
        </View>

        {mode === 'locked' ? (
          <Button
            title="Unlock"
            size="lg"
            loading={busy}
            onPress={onUnlock}
            className="self-stretch"
          />
        ) : null}
        {unavailable ? (
          <Button title="Continue" size="lg" onPress={onContinue} className="self-stretch" />
        ) : null}
      </View>
    </SafeAreaView>
  );
}
