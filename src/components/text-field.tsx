import { useId, type ComponentRef, type Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme';

import { ThemedText } from './themed-text';

export type TextFieldProps = TextInputProps & {
  label: string;
  /** Shown under the field in the danger color; also announced by screen readers. */
  error?: string;
  /** Quiet helper text, shown when there is no error. */
  hint?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
  className?: string;
};

export function TextField({ label, error, hint, ref, className, ...props }: TextFieldProps) {
  const { colors } = useTheme();
  const messageId = useId();
  const message = error ?? hint;

  return (
    <View className={`gap-xs ${className ?? ''}`}>
      <ThemedText
        variant="subhead"
        weight="medium"
        tone="muted"
        className="px-xs"
        // The field itself announces this label; hide the duplicate from screen readers.
        importantForAccessibility="no"
        accessibilityElementsHidden
      >
        {label}
      </ThemedText>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={message}
        aria-describedby={message ? messageId : undefined}
        aria-invalid={!!error}
        placeholderTextColor={colors['ink-faint']}
        selectionColor={colors.accent}
        className={`min-h-[52px] rounded-lg border bg-raised px-xl py-sm font-sans-regular text-body text-ink focus:border-accent ${
          error ? 'border-danger' : 'border-border-strong'
        }`}
        style={{ borderCurve: 'continuous' }}
        {...props}
      />
      {message ? (
        <ThemedText
          nativeID={messageId}
          variant="footnote"
          tone={error ? 'danger' : 'muted'}
          className="px-xs"
          accessibilityLiveRegion={error ? 'polite' : undefined}
        >
          {message}
        </ThemedText>
      ) : null}
    </View>
  );
}
