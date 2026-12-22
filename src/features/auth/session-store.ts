import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

export type AuthStatus = 'loading' | 'signed-in' | 'signed-out';

type SessionState = {
  /** `loading` until the saved session has been read from secure storage. */
  status: AuthStatus;
  session: Session | null;
  setSession: (session: Session | null) => void;
};

/** The single source of truth for "who is signed in", fed by Supabase's auth events. */
export const useSessionStore = create<SessionState>()((set) => ({
  status: 'loading',
  session: null,
  setSession: (session) => set({ session, status: session ? 'signed-in' : 'signed-out' }),
}));

export const useAuthStatus = () => useSessionStore((s) => s.status);
export const useSignedInEmail = () => useSessionStore((s) => s.session?.user.email ?? null);
