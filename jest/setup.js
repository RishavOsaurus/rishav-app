// Reanimated 4's bundled mock (`react-native-reanimated/mock`) loads native-only
// code that crashes under Jest ("setCSSEventHandler is not available"), and
// expo-router/testing-library then silently falls back to an empty module.
// So both the library and its mock entry point resolve to one small stand-in.
jest.mock('react-native-reanimated', () => require('./reanimated-stand-in'));
jest.mock('react-native-reanimated/mock', () => require('./reanimated-stand-in'));

// There is no native SQLite under Jest. SQLiteProvider opens a fresh in-memory
// database on Node's built-in SQLite (jest/expo-sqlite-fake.js), runs the app's
// onInit (migrations) and then renders, so screens run on real SQL.
jest.mock('expo-sqlite', () => {
  const React = require('react');
  const { createExpoSqliteFake } = require('./expo-sqlite-fake');
  return {
    __esModule: true,
    SQLiteProvider: ({ children, onInit }) => {
      const [ready, setReady] = React.useState(false);
      React.useEffect(() => {
        const db = createExpoSqliteFake();
        Promise.resolve(onInit ? onInit(db) : undefined).then(() => setReady(true));
      }, [onInit]);
      return ready ? children : null;
    },
    useSQLiteContext: () => {
      throw new Error(
        'Use getAppDb() in app code; tests get a real database through SQLiteProvider.',
      );
    },
  };
});

// No network or .env under Jest: the app's Supabase client is a local fake
// (jest/supabase-fake.ts). Tests run signed in as the owner unless they say
// otherwise; see supabaseFake.reset().
jest.mock('@/lib/supabase', () => require('./supabase-fake'));

// No Face ID under Jest: by default the phone has a passcode and unlocking
// succeeds, so screens render as the owner sees them after unlocking.
// App-lock tests override these per test.
jest.mock('expo-local-authentication', () => ({
  __esModule: true,
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  getEnrolledLevelAsync: jest.fn(async () => 3),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));

// UUIDs: expo-crypto's native module isn't in Jest; Node's crypto gives the same v4 UUIDs.
jest.mock('expo-crypto', () => ({
  __esModule: true,
  randomUUID: () => require('crypto').randomUUID(),
}));

// TanStack Query hands results to React on a 0 ms timer by default. Tests don't
// advance timers, so use the microtask queue, which React's act() flushes.
require('@tanstack/react-query').notifyManager.setScheduler(queueMicrotask);

// Local notifications: an in-memory fake (jest/notifications-fake.js).
jest.mock('expo-notifications', () => require('./notifications-fake').createNotificationsFake());

// Connectivity: online, with no changes, unless a test says otherwise.
// The contact picker: tests choose what it returns (see contacts-fake.js).
jest.mock('expo-contacts', () => require('./contacts-fake').createContactsFake());

jest.mock('expo-network', () => ({
  __esModule: true,
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
  getNetworkStateAsync: jest.fn(async () => ({ isConnected: true, isInternetReachable: true })),
}));

// Updates: running as installed, with no update downloaded.
jest.mock('expo-updates', () => ({
  __esModule: true,
  isEnabled: true,
  isEmbeddedLaunch: true,
  updateId: null,
  createdAt: null,
}));

// Alarms: an in-memory fake. Jest looks like Expo Go, where alarms are off, so
// tests about alarms also mock '@/lib/alarms/native' to return it.
jest.mock('react-native-alarm-scheduler', () => require('./alarms-fake').createAlarmsFake());

// Files, pickers, sharing and the in-app browser: in-memory (jest/files-fake.js).
jest.mock('expo-file-system', () => require('./files-fake').fileSystem);
jest.mock('expo-document-picker', () => require('./files-fake').documentPicker);
jest.mock('expo-image-picker', () => require('./files-fake').imagePicker);
jest.mock('expo-sharing', () => require('./files-fake').sharing);
jest.mock('expo-web-browser', () => require('./files-fake').webBrowser);
