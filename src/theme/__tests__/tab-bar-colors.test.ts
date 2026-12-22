import { palette, type ColorScheme } from '../tokens';
import { contrastRatio } from './contrast';

const schemes: ColorScheme[] = ['light', 'dark'];

describe.each(schemes)('tab bar colors, %s theme', (scheme) => {
  const p = palette[scheme];

  it('icons on the bar are at least 3:1 (WCAG non-text)', () => {
    expect(contrastRatio(p['on-bar'], p.bar)).toBeGreaterThanOrEqual(3);
  });

  it("the current tab's label is at least 4.5:1 (WCAG AA text)", () => {
    expect(contrastRatio(p['on-bar-active'], p['bar-active'])).toBeGreaterThanOrEqual(4.5);
  });

  it('the current tab stands out from the bar', () => {
    expect(contrastRatio(p['bar-active'], p.bar)).toBeGreaterThanOrEqual(3);
  });
});

it('the bar stays dark in both themes (it does not flip like the accent)', () => {
  // Dark bar = low luminance: white-ish icons read on it in both themes.
  for (const scheme of schemes) {
    expect(contrastRatio(palette[scheme].bar, '#FFFFFF')).toBeGreaterThanOrEqual(7);
  }
});
