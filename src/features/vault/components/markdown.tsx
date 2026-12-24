import { useMemo } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useTheme, type TypeVariant } from '@/theme';

import { parseMarkdown, type Block, type Span } from '../domain/markdown';

const HEADINGS = { 1: 'title', 2: 'title-2', 3: 'headline' } as const;

function Spans({
  spans,
  variant = 'body',
  muted = false,
}: {
  spans: readonly Span[];
  variant?: TypeVariant;
  muted?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <ThemedText variant={variant} tone={muted ? 'muted' : 'default'} className="shrink" selectable>
      {spans.map((s, i) => (
        <ThemedText
          key={i}
          variant={variant}
          accessibilityRole={s.url ? 'link' : undefined}
          weight={s.bold ? 'bold' : undefined}
          tone={s.url ? 'accent' : muted ? 'muted' : 'default'}
          onPress={s.url ? () => void Linking.openURL(s.url as string).catch(() => {}) : undefined}
          style={{
            ...(s.italic ? { fontStyle: 'italic' as const } : {}),
            ...(s.struck ? { textDecorationLine: 'line-through' as const } : {}),
            ...(s.url ? { textDecorationLine: 'underline' as const } : {}),
            ...(s.code ? { fontFamily: 'Menlo', backgroundColor: colors.sunken } : {}),
          }}
        >
          {s.text}
        </ThemedText>
      ))}
    </ThemedText>
  );
}

/** Markdown as text. With `onToggle`, its checkboxes can be ticked. */
export function Markdown({ body, onToggle }: { body: string; onToggle?: (line: number) => void }) {
  const blocks = useMemo(() => parseMarkdown(body), [body]);
  return (
    <View className="gap-md">
      {blocks.map((block, i) => (
        <BlockView key={i} block={block} onToggle={onToggle} />
      ))}
    </View>
  );
}

function BlockView({ block, onToggle }: { block: Block; onToggle?: (line: number) => void }) {
  const { colors } = useTheme();
  switch (block.kind) {
    case 'heading':
      return <Spans spans={block.spans} variant={HEADINGS[block.level]} />;
    case 'paragraph':
      return <Spans spans={block.spans} />;
    case 'quote':
      return (
        <View className="border-l-2 border-accent pl-md">
          <Spans spans={block.spans} muted />
        </View>
      );
    case 'item':
      return (
        <View className="flex-row gap-sm" style={{ paddingLeft: block.depth * 16 }}>
          <ThemedText tone="muted">{block.mark}</ThemedText>
          <Spans spans={block.spans} />
        </View>
      );
    case 'check':
      return (
        <Pressable
          disabled={!onToggle}
          onPress={() => onToggle?.(block.line)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: block.done }}
          accessibilityLabel={block.spans.map((s) => s.text).join('')}
          className="min-h-[44px] flex-row items-center gap-md active:opacity-85"
          style={{ paddingLeft: block.depth * 16 }}
        >
          <View
            className={`h-[24px] w-[24px] items-center justify-center rounded-full border ${
              block.done ? 'border-accent bg-accent' : 'border-border-strong'
            }`}
          >
            {block.done ? <Icon name="check" color={colors['on-accent']} size={14} /> : null}
          </View>
          <Spans spans={block.spans} muted={block.done} />
        </Pressable>
      );
    case 'code':
      return (
        <View className="rounded-lg bg-sunken p-md">
          <ThemedText variant="footnote" style={{ fontFamily: 'Menlo' }} selectable>
            {block.text}
          </ThemedText>
        </View>
      );
    case 'rule':
      return <View className="h-px bg-border-strong" />;
  }
}
