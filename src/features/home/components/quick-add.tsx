import { router, type Href } from 'expo-router';
import { Pressable, ScrollView } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { newDocumentHref } from '@/features/documents/routes';
import { newTransactionHref } from '@/features/money/routes';
import { newEntryHref, newNoteHref } from '@/features/vault/routes';
import { spacing, useTheme } from '@/theme';

const ACTIONS: { title: string; label: string; icon: IconName; href: Href }[] = [
  { title: 'Task', label: 'Add task', icon: 'plan', href: '/task/new' },
  { title: 'Expense', label: 'Add expense', icon: 'minus', href: newTransactionHref('expense') },
  { title: 'Income', label: 'Add income', icon: 'add', href: newTransactionHref('income') },
  {
    title: 'Reminder',
    label: 'Add reminder',
    icon: 'bell',
    href: { pathname: '/task/new', params: { remind: '1' } },
  },
  { title: 'Note', label: 'Write a note', icon: 'note', href: newNoteHref() },
  { title: 'Journal', label: 'Write in the journal', icon: 'journal', href: newEntryHref() },
  { title: 'Document', label: 'Add document', icon: 'documents', href: newDocumentHref() },
];

/** One tap to add the things added most. Scrolls sideways. */
export function QuickAdd() {
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel="Quick add"
      className="-mx-lg"
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}
    >
      {ACTIONS.map((a) => (
        <Pressable
          key={a.title}
          onPress={() => router.push(a.href)}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          className="min-h-[44px] flex-row items-center gap-sm rounded-full border border-rim bg-surface px-lg active:bg-sunken"
        >
          <Icon name={a.icon} color={colors['ink-muted']} size={16} />
          <ThemedText variant="subhead" weight="medium">
            {a.title}
          </ThemedText>
        </Pressable>
      ))}
    </ScrollView>
  );
}
