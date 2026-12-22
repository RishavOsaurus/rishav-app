import { Text, type TextProps } from 'react-native';

import { typeScale, type FontWeight, type TypeVariant } from '@/theme';

// Full class strings so Tailwind can see them at build time.
const variantClass: Record<TypeVariant, string> = {
  'large-title': 'text-large-title',
  title: 'text-title',
  'title-2': 'text-title-2',
  headline: 'text-headline',
  body: 'text-body',
  callout: 'text-callout',
  subhead: 'text-subhead',
  footnote: 'text-footnote',
  caption: 'text-caption',
};

const weightClass: Record<FontWeight, string> = {
  regular: 'font-sans-regular',
  medium: 'font-sans-medium',
  semibold: 'font-sans-semibold',
  bold: 'font-sans-bold',
};

const toneClass = {
  default: 'text-ink',
  muted: 'text-ink-muted',
  faint: 'text-ink-faint',
  accent: 'text-accent',
  danger: 'text-danger',
  'on-accent': 'text-on-accent',
  'on-bar-active': 'text-on-bar-active',
} as const;

export type TextTone = keyof typeof toneClass;

export type ThemedTextProps = TextProps & {
  variant?: TypeVariant;
  /** Overrides the variant's weight, e.g. a bold name inside a regular sentence. */
  weight?: FontWeight;
  tone?: TextTone;
  className?: string;
};

/** All app text goes through here, so sizes, fonts and colors always come from tokens. */
export function ThemedText({
  variant = 'body',
  weight,
  tone = 'default',
  className,
  ...props
}: ThemedTextProps) {
  const isHeading = variant === 'large-title' || variant === 'title' || variant === 'title-2';
  const resolvedWeight = weight ?? typeScale[variant].weight;
  return (
    <Text
      accessibilityRole={isHeading ? 'header' : undefined}
      className={`${variantClass[variant]} ${weightClass[resolvedWeight]} ${toneClass[tone]} ${
        className ?? ''
      }`}
      {...props}
    />
  );
}
