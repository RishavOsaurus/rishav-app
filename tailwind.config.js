// Tailwind reads design values from src/theme/tokens.ts (loaded through
// Tailwind's TypeScript-aware config loader), so the two never drift apart.
const { palette, spacing, radius, typeScale, fontFamily } = require('./src/theme/tokens.ts');

const colors = Object.fromEntries(
  Object.keys(palette.light).map((name) => [name, `rgb(var(--color-${name}) / <alpha-value>)`]),
);

const px = (scale) => Object.fromEntries(Object.entries(scale).map(([k, v]) => [k, `${v}px`]));

const fontSize = Object.fromEntries(
  Object.entries(typeScale).map(([name, t]) => [
    name,
    [`${t.fontSize}px`, { lineHeight: `${t.lineHeight}px`, letterSpacing: `${t.letterSpacing}px` }],
  ]),
);

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    colors: { transparent: 'transparent', current: 'currentColor', ...colors },
    spacing: px(spacing),
    borderRadius: px(radius),
    fontSize,
    // `font-sans-regular`, `font-sans-semibold`, ... pick one font file per weight.
    fontFamily: Object.fromEntries(Object.entries(fontFamily).map(([k, v]) => [`sans-${k}`, [v]])),
    // Weight comes from the font file. A `fontWeight` on a custom font makes iOS
    // fake the weight or fall back to the system font, so those classes are off.
    fontWeight: {},
    extend: {},
  },
  plugins: [],
};
