/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['**/*.test.ts', '**/*.test.tsx'],
  testPathIgnorePatterns: ['/node_modules/', '/.expo/'],
  // Screen tests start the whole app on a real database; under a full parallel
  // run the first one in a file can pass Jest's 5 s default on its own.
  testTimeout: 20000,
  setupFiles: ['<rootDir>/jest/setup.js'],
  // NativeWind compiles global.css at build time; tests don't need it.
  moduleNameMapper: { '\\.css$': '<rootDir>/jest/style-mock.js' },
};
