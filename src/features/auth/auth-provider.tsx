import { useEffect, useState, type ReactNode } from 'react';

import { getSupabase } from '@/lib/supabase';

import { useSessionStore } from './session-store';

/**
 * Keeps the session store in step with Supabase. Supabase replays the saved
 * session (INITIAL_SESSION) on subscribe, then reports sign-in, sign-out and
 * token refreshes. Creating the client during render means a settings problem
 * is caught by the root ErrorBoundary and shown as a readable message.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [supabase] = useState(getSupabase);
  const setSession = useSessionStore((s) => s.setSession);

  useEffect(() => {
    // Keep this callback synchronous: awaiting Supabase calls inside it can deadlock.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setSession(session));
    return () => data.subscription.unsubscribe();
  }, [supabase, setSession]);

  return children;
}
