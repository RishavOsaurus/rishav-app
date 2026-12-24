import { AuthApiError, type Session } from '@supabase/supabase-js';

/**
 * A stand-in for the Supabase client under Jest: no network, no .env needed.
 * Tests run signed in as the owner unless they call `supabaseFake.reset(false)`.
 * Wired up for every test in jest/setup.js.
 */
export const OWNER_EMAIL = 'owner@example.com';
export const OWNER_PASSWORD = 'correct horse battery staple';

const ownerSession = {
  access_token: 'test-access-token',
  refresh_token: 'test-refresh-token',
  expires_in: 3600,
  token_type: 'bearer',
  user: {
    id: '00000000-0000-4000-8000-000000000001',
    email: OWNER_EMAIL,
    aud: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    created_at: '2026-12-15T00:00:00Z',
  },
} as Session;

type Listener = (event: string, session: Session | null) => void;
const listeners = new Set<Listener>();
let current: Session | null = ownerSession;
let nextFailure: unknown = null;

const emit = (event: string) => listeners.forEach((listener) => listener(event, current));

const auth = {
  onAuthStateChange: jest.fn((listener: Listener) => {
    listeners.add(listener);
    listener('INITIAL_SESSION', current);
    return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
  }),
  signInWithPassword: jest.fn(async ({ email, password }: { email: string; password: string }) => {
    if (nextFailure) {
      const failure = nextFailure;
      nextFailure = null;
      throw failure;
    }
    if (email !== OWNER_EMAIL || password !== OWNER_PASSWORD) {
      return {
        data: { session: null, user: null },
        error: new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'),
      };
    }
    current = ownerSession;
    emit('SIGNED_IN');
    return { data: { session: current, user: current.user }, error: null };
  }),
  signOut: jest.fn(async () => {
    current = null;
    emit('SIGNED_OUT');
    return { error: null };
  }),
  startAutoRefresh: jest.fn(),
  stopAutoRefresh: jest.fn(),
};

/**
 * A tiny in-memory table store behind `from(table)`: upsert, paged select and
 * head counts, which is all the backup and restore use.
 */
type Row = Record<string, unknown> & { id: string };
const tables = new Map<string, Map<string, Row>>();
const tableRows = (name: string) => {
  if (!tables.has(name)) tables.set(name, new Map());
  return tables.get(name)!;
};
let tableError: string | null = null;
const takeError = () => (tableError ? { message: tableError } : null);

const from = (name: string) => ({
  upsert: async (rows: Row[]) => {
    const error = takeError();
    if (!error)
      for (const row of rows)
        tableRows(name).set(row.id, { ...row, user_id: ownerSession.user.id });
    return { data: null, error };
  },
  select: (_columns: string, options?: { count?: 'exact'; head?: boolean }) => {
    if (options?.head) {
      const error = takeError();
      return Promise.resolve({ data: null, count: error ? null : tableRows(name).size, error });
    }
    const sorted = () => [...tableRows(name).values()].sort((a, b) => a.id.localeCompare(b.id));
    return {
      order: () => ({
        range: async (start: number, end: number) => {
          const error = takeError();
          return { data: error ? null : sorted().slice(start, end + 1), error };
        },
      }),
    };
  },
});

/** The private bucket: paths only. `failTableCalls` stands for no connection here too. */
const stored = new Set<string>();
const storage = {
  from: () => ({
    upload: async (path: string) => {
      const error = takeError();
      if (!error) stored.add(path);
      return { data: null, error };
    },
    remove: async (paths: string[]) => {
      const error = takeError();
      if (!error) paths.forEach((p) => stored.delete(p));
      return { data: null, error };
    },
    createSignedUrl: async (path: string, seconds: number) => {
      const error = takeError();
      const signedUrl = `https://files.example/${path}?for=${seconds}`;
      return { data: error ? null : { signedUrl }, error };
    },
  }),
};

const client = { auth, from, storage };

export const supabaseFake = {
  auth,
  /** Start a test signed in (default) or signed out, with fresh call counts. */
  reset(signedIn = true) {
    current = signedIn ? ownerSession : null;
    nextFailure = null;
    listeners.clear();
    tables.clear();
    stored.clear();
    tableError = null;
    Object.values(auth).forEach((fn) => fn.mockClear());
  },
  /** Rows the app has backed up to a table. */
  rows: (name: string) => [...tableRows(name).values()],
  /** The files in the private bucket. */
  files: () => [...stored],
  /** Put rows in the cloud, as if backed up from another install. */
  seed: (name: string, rows: Row[]) =>
    rows.forEach((row) => tableRows(name).set(row.id, { ...row })),
  /** Make every table call fail with this message (null: work again). */
  failTableCalls(message: string | null) {
    tableError = message;
  },
  /** Make the next sign-in attempt throw, e.g. `new TypeError('Network request failed')`. */
  failNextSignIn(error: unknown) {
    nextFailure = error;
  },
};

export const getSupabase = () => client;
