import { versionLines } from '../version-lines';

const installed = { version: '1.0.0', build: '1', inExpoGo: false, updatedAt: null };

describe('About lines', () => {
  it('says when the app runs in Expo Go', () => {
    expect(versionLines({ ...installed, inExpoGo: true })).toEqual({
      version: 'Version 1.0.0 (1)',
      source: 'Running in Expo Go, for testing.',
    });
  });

  it('says when nothing has been updated since installing', () => {
    expect(versionLines(installed).source).toBe('As installed, no updates since.');
  });

  it('shows when the running update was published, in the owner’s calendar', () => {
    const updated = { ...installed, updatedAt: new Date(2026, 11, 16, 9, 5) };
    expect(versionLines(updated).source).toBe('Updated 16 Dec 2026, 09:05.');
    expect(versionLines(updated, 'bs').source).toBe('Updated Poush 1, 2083, 09:05.');
  });
});
