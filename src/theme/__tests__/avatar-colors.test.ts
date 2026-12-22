import { palette, type ColorScheme, type ColorToken } from '../tokens';
import { contrastRatio } from './contrast';

const tones: ColorToken[] = [
  'avatar-1',
  'avatar-2',
  'avatar-3',
  'avatar-4',
  'avatar-5',
  'avatar-6',
];

describe.each(['light', 'dark'] as ColorScheme[])('avatar tints (%s)', (scheme) => {
  const p = palette[scheme];
  it.each(tones)('initials (ink) on %s are at least 4.5:1', (tone) => {
    expect(contrastRatio(p.ink, p[tone])).toBeGreaterThanOrEqual(4.5);
  });
});
