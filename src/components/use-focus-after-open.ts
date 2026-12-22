import { useNavigation } from 'expo-router';
import { useEffect, useRef, type ComponentRef } from 'react';
import type { TextInput } from 'react-native';

/** Longer than the native push/sheet animation, in case the end event never comes. */
const FALLBACK_MS = 600;

/**
 * Puts the cursor in a field once the screen has finished opening. Focusing
 * during the slide-in (autoFocus) makes iOS shift the page for the keyboard
 * before it has settled, which pushed the title out of view.
 */
export function useFocusAfterOpen(enabled = true) {
  const ref = useRef<ComponentRef<typeof TextInput>>(null);
  const navigation = useNavigation();

  useEffect(() => {
    if (!enabled) return;
    let done = false;
    const focus = () => {
      if (done) return;
      done = true;
      ref.current?.focus();
    };
    const unsubscribe = navigation.addListener(
      'transitionEnd' as never,
      (e: { data?: { closing?: boolean } }) => {
        if (!e?.data?.closing) focus();
      },
    );
    const timer = setTimeout(focus, FALLBACK_MS);
    return () => {
      done = true;
      unsubscribe();
      clearTimeout(timer);
    };
  }, [enabled, navigation]);

  return ref;
}
