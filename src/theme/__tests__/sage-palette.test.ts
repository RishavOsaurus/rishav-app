import { palette, type ColorScheme, type ColorToken } from '../tokens';
import { contrastRatio } from './contrast';

// Surfaces added with the sage-mist direction (docs/design inspo.png).
const schemes: ColorScheme[] = ['light', 'dark'];
const newBackgrounds: ColorToken[] = ['canvas-top', 'raised'];
const textColors: ColorToken[] = ['ink', 'ink-muted', 'ink-faint', 'accent', 'danger'];

describe.each(schemes)('sage palette, %s theme', (scheme) => {
  const p = palette[scheme];

  it.each(textColors.flatMap((fg) => newBackgrounds.map((bg) => [fg, bg] as const)))(
    '%s text on %s is at least 4.5:1 (WCAG AA)',
    (fg, bg) => {
      expect(contrastRatio(p[fg], p[bg])).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(['canvas-top', 'canvas', 'surface', 'raised'] as const)(
    'control borders and warm highlights are at least 3:1 on %s',
    (bg) => {
      expect(contrastRatio(p['border-strong'], p[bg])).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(p.warm, p[bg])).toBeGreaterThanOrEqual(3);
    },
  );

  it('the deep accent stands out from the background (tab bar, active chips)', () => {
    expect(contrastRatio(p.accent, p.canvas)).toBeGreaterThanOrEqual(3);
  });
});
