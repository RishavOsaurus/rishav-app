/**
 * The single source of design values for The Rishav App ("Quiet Personalism",
 * sage-mist direction from docs/design inspo.png).
 *
 * Colors live ONLY here. Screens and components use them through NativeWind
 * class names (`bg-canvas`, `text-ink`) or `useTheme()` for JS-only consumers.
 * `tailwind.config.js` reads this file so the class names and these values
 * can never drift apart.
 */

export type ColorScheme = 'light' | 'dark';

export type ColorToken =
  | 'canvas' // app background (bottom of the soft sage gradient)
  | 'canvas-top' // a slightly deeper sage; unused since the background gradient was removed (it banded on device)
  | 'surface' // frosted cards and inputs
  | 'raised' // brightest fill: selected chips, pills on dark
  | 'sunken' // recessed areas, pressed rows
  | 'rim' // the light edge around frosted cards
  | 'ink' // primary text
  | 'ink-muted' // secondary text
  | 'ink-faint' // tertiary text, placeholders
  | 'border' // hairline dividers (decorative)
  | 'border-strong' // boundaries of controls (WCAG 3:1)
  | 'accent' // deep teal-green: primary actions, tab bar, selection
  | 'on-accent' // text and icons on an accent fill
  | 'accent-soft' // tinted background for selected or highlighted areas
  | 'accent-ink' // text on accent-soft
  | 'warm' // small warm highlights (status icons). Not for body text.
  | 'danger' // errors and destructive actions
  // The floating tab bar keeps the reference's deep teal pill in BOTH themes,
  // so it has its own colors instead of the (theme-flipping) accent.
  | 'bar'
  | 'on-bar' // icons on the bar
  | 'bar-active' // the current tab's light pill
  | 'on-bar-active' // icon and label in that pill
  // Quiet tints behind a person's initials (text on them is 'ink'), so people
  // are told apart at a glance without loud colour.
  | 'avatar-1'
  | 'avatar-2'
  | 'avatar-3'
  | 'avatar-4'
  | 'avatar-5'
  | 'avatar-6';

/** Sage-mist palette, from docs/design inspo.png. Every text pair is AA-tested. */
export const palette: Record<ColorScheme, Record<ColorToken, string>> = {
  light: {
    canvas: '#DAE2DE',
    'canvas-top': '#C4D1CC',
    surface: '#E9EEEB',
    raised: '#F8FAF9',
    sunken: '#CAD5D0',
    rim: '#F4F7F5',
    ink: '#0E1F1B',
    'ink-muted': '#3D504B',
    'ink-faint': '#465953',
    border: '#C2CDC8',
    'border-strong': '#5F726C',
    accent: '#0F3A34',
    'on-accent': '#F4F8F6',
    'accent-soft': '#C2D3CC',
    'accent-ink': '#0F3A34',
    warm: '#A84F0A',
    danger: '#8E2A1E',
    bar: '#0F3A34',
    'on-bar': '#F4F8F6',
    'bar-active': '#F8FAF9',
    'on-bar-active': '#0E1F1B',
    'avatar-1': '#C9D8CF', // sage
    'avatar-2': '#E4D2C6', // clay
    'avatar-3': '#C9D5DE', // slate
    'avatar-4': '#E4DBC2', // sand
    'avatar-5': '#DACCD8', // mauve
    'avatar-6': '#CCD6BE', // moss
  },
  dark: {
    canvas: '#0E1513',
    'canvas-top': '#1B2824',
    surface: '#17211E',
    raised: '#22302B',
    sunken: '#0A100E',
    rim: '#2A3934',
    ink: '#E7EFEB',
    'ink-muted': '#A3B5AF',
    'ink-faint': '#8A9B95',
    border: '#24312D',
    'border-strong': '#6D817A',
    accent: '#A9D2C4',
    'on-accent': '#0B241F',
    'accent-soft': '#1F302A',
    'accent-ink': '#B8DCD0',
    warm: '#F0913F',
    danger: '#EE9282',
    bar: '#1D4038',
    'on-bar': '#E7EFEB',
    'bar-active': '#CFE3DB',
    'on-bar-active': '#0B241F',
    'avatar-1': '#2B3D36',
    'avatar-2': '#46342B',
    'avatar-3': '#2B3843',
    'avatar-4': '#433C27',
    'avatar-5': '#3E3140',
    'avatar-6': '#36402A',
  },
};

/** 4-point grid. Named by size, not by use. */
export const spacing = {
  0: 0,
  px: 1,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 48,
  '5xl': 64,
} as const;

/** Generous, soft corners; pills and circles use `full`. */
export const radius = {
  none: 0,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
  full: 9999,
} as const;

/**
 * Plus Jakarta Sans, one file per weight (custom fonts set weight through the
 * family name; `fontWeight` would make iOS fake it). Loaded in the root layout.
 */
export const fontFamily = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
} as const;

export type FontWeight = keyof typeof fontFamily;

/**
 * Type ramp. Jakarta runs wider than SF Pro, so sizes sit a step below Apple's
 * ramp. Text scales with the device text-size setting.
 */
export const typeScale = {
  'large-title': { fontSize: 32, lineHeight: 40, weight: 'semibold', letterSpacing: -0.6 },
  title: { fontSize: 26, lineHeight: 32, weight: 'semibold', letterSpacing: -0.4 },
  'title-2': { fontSize: 20, lineHeight: 26, weight: 'semibold', letterSpacing: -0.2 },
  headline: { fontSize: 16, lineHeight: 22, weight: 'semibold', letterSpacing: -0.1 },
  body: { fontSize: 16, lineHeight: 24, weight: 'regular', letterSpacing: 0 },
  callout: { fontSize: 15, lineHeight: 22, weight: 'regular', letterSpacing: 0 },
  subhead: { fontSize: 14, lineHeight: 20, weight: 'regular', letterSpacing: 0 },
  footnote: { fontSize: 13, lineHeight: 18, weight: 'regular', letterSpacing: 0 },
  caption: { fontSize: 12, lineHeight: 16, weight: 'medium', letterSpacing: 0.1 },
} as const satisfies Record<
  string,
  { fontSize: number; lineHeight: number; weight: FontWeight; letterSpacing: number }
>;

export type TypeVariant = keyof typeof typeScale;

/** Durations in ms and a shared easing, so motion across the app feels related. */
/** Shadows, as `boxShadow` strings. Only floating chrome casts one. */
export const shadows = {
  floating: '0 8px 24px rgba(8, 28, 24, 0.22)',
} as const;

export const motion = {
  fast: 150, // press and toggle feedback
  base: 220, // element enter/exit
  slow: 320, // large surfaces
  /** ease-out-quint: quick start, soft landing. */
  easeOut: [0.22, 1, 0.36, 1] as const,
} as const;

/** Minimum touch target (Apple HIG 44pt; Android's 48dp is met by padding). */
export const minTouchTarget = 44;

/** Turns `#RRGGBB` into `R G B`, the form Tailwind's `<alpha-value>` needs. */
export function hexToRgbChannels(hex: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`Expected #RRGGBB, got "${hex}"`);
  const n = parseInt(match[1], 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

/** CSS variables for one scheme, e.g. `{ '--color-canvas': '246 242 233' }`. */
export function cssVariablesFor(scheme: ColorScheme): Record<string, string> {
  return Object.fromEntries(
    Object.entries(palette[scheme]).map(([name, hex]) => [
      `--color-${name}`,
      hexToRgbChannels(hex),
    ]),
  );
}
