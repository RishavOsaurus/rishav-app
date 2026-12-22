import appJson from '../../app.json';

// Guards the app identity the owner sees on their phone and the deep-link scheme
// that auth redirects will rely on later.
describe('app config', () => {
  it('is named The Rishav App', () => {
    expect(appJson.expo.name).toBe('The Rishav App');
  });

  it('has a stable URL scheme', () => {
    expect(appJson.expo.scheme).toBe('rishavapp');
  });
});
