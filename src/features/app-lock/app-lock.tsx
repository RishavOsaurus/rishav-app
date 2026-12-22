import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';

import { LockScreen } from './lock-screen';
import { shouldLock } from './lock-timing';
import { attemptUnlock } from './unlock';

type Phase = 'unlocked' | 'locked' | 'unavailable';

type AppLockProps = {
  /** Only a signed-in app locks; the sign-in screen has nothing to hide. */
  enabled: boolean;
  children: ReactNode;
};

/**
 * Keeps the app covered until the owner unlocks it: on every cold start, and
 * after more than a minute in the background. While the app isn't in the
 * foreground (app switcher, Control Center) it shows a plain cover, so the
 * snapshot the phone takes never shows personal data.
 */
export function AppLock({ enabled, children }: AppLockProps) {
  // Mounted only once the session is known, so `enabled` here means "signed in at launch".
  const [phase, setPhase] = useState<Phase>(enabled ? 'locked' : 'unlocked');
  const [appActive, setAppActive] = useState(
    AppState.currentState !== 'background' && AppState.currentState !== 'inactive',
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** Bumped whenever the unlock prompt should open on its own. */
  const [promptRequest, setPromptRequest] = useState(enabled ? 1 : 0);

  const enabledRef = useRef(enabled);
  const backgroundedAt = useRef<number | null>(null);
  const prompting = useRef(false);
  /** The owner saw "App lock is off" this session; don't nag on every return. */
  const lockDismissed = useRef(false);

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const outcome = await attemptUnlock();
      if (outcome.kind === 'unlocked') setPhase('unlocked');
      else if (outcome.kind === 'unavailable') setPhase('unavailable');
      else setMessage(outcome.message);
    } finally {
      prompting.current = false;
      setBusy(false);
    }
  }, []);

  // Signing out drops the lock; signing in during this session doesn't lock
  // (the password was just typed). Adjusted during render, as React recommends.
  const [prevEnabled, setPrevEnabled] = useState(enabled);
  if (enabled !== prevEnabled) {
    setPrevEnabled(enabled);
    if (!enabled) {
      setPhase('unlocked');
      setMessage(null);
    }
  }

  useEffect(() => {
    enabledRef.current = enabled;
    if (!enabled) backgroundedAt.current = null;
  }, [enabled]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      setAppActive(next === 'active');
      if (!enabledRef.current) return;
      if (next === 'background') {
        backgroundedAt.current ??= Date.now();
      } else if (next === 'active') {
        const since = backgroundedAt.current;
        backgroundedAt.current = null;
        if (!lockDismissed.current && shouldLock(Date.now(), since)) {
          setPhase('locked');
          setPromptRequest((n) => n + 1);
        }
      }
    });
    return () => subscription.remove();
  }, []);

  // Open the prompt by itself on launch and on return. After a cancel it waits
  // for the Unlock button, so it never loops.
  useEffect(() => {
    if (promptRequest > 0) unlock();
  }, [promptRequest, unlock]);

  const covered = enabled && (phase !== 'unlocked' || !appActive);
  const mode = phase === 'unlocked' ? 'cover' : phase;

  return (
    <View className="flex-1">
      <View
        className="flex-1"
        importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={covered}
      >
        {children}
      </View>
      {covered ? (
        <LockScreen
          mode={mode}
          busy={busy}
          message={message}
          onUnlock={unlock}
          onContinue={() => {
            lockDismissed.current = true;
            setPhase('unlocked');
          }}
        />
      ) : null}
    </View>
  );
}
