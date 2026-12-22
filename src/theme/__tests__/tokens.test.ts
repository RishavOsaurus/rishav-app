import {
  cssVariablesFor,
  hexToRgbChannels,
  palette,
  type ColorScheme,
  type ColorToken,
} from '../tokens';
import { contrastRatio } from './contrast';

const schemes: ColorScheme[] = ['light', 'dark'];
const backgrounds: ColorToken[] = ['canvas', 'surface', 'sunken'];
const textColors: ColorToken[] = ['ink', 'ink-muted', 'ink-faint', 'accent', 'danger'];

describe('palette contrast (WCAG AA)', () => {
  describe.each(schemes)('%s theme', (scheme) => {
    const p = palette[scheme];

    it.each(textColors.flatMap((fg) => backgrounds.map((bg) => [fg, bg] as const)))(
      '%s text on %s is at least 4.5:1',
      (fg, bg) => {
        expect(contrastRatio(p[fg], p[bg])).toBeGreaterThanOrEqual(4.5);
      },
    );

    it('text on accent fills and soft accent areas is at least 4.5:1', () => {
      expect(contrastRatio(p['on-accent'], p.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(p['accent-ink'], p['accent-soft'])).toBeGreaterThanOrEqual(4.5);
    });

    it.each(['canvas', 'surface'] as const)('control borders are at least 3:1 on %s', (bg) => {
      expect(contrastRatio(p['border-strong'], p[bg])).toBeGreaterThanOrEqual(3);
    });
  });

  it('both themes define the same tokens', () => {
    expect(Object.keys(palette.dark).sort()).toEqual(Object.keys(palette.light).sort());
  });
});

describe('hexToRgbChannels', () => {
  it('converts #RRGGBB to space-separated channels', () => {
    expect(hexToRgbChannels('#2E5A44')).toBe('46 90 68');
    expect(hexToRgbChannels('#ffffff')).toBe('255 255 255');
  });

  it('rejects anything that is not #RRGGBB', () => {
    expect(() => hexToRgbChannels('#fff')).toThrow();
    expect(() => hexToRgbChannels('rgb(0,0,0)')).toThrow();
  });
});

describe('cssVariablesFor', () => {
  it('produces one CSS variable per color token', () => {
    const vars = cssVariablesFor('light');
    expect(Object.keys(vars)).toHaveLength(Object.keys(palette.light).length);
    expect(vars['--color-canvas']).toBe(hexToRgbChannels(palette.light.canvas));
  });
});
