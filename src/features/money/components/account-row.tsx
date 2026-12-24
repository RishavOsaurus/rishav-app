import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/theme';

import type { AccountItem } from '../data/accounts-repo';
import { formatMoney } from '../domain/amount';
import { ACCOUNT_TYPE_LABELS } from '../domain/types';
import { accountHref } from '../routes';

/** "NPR 1,250", or "NPR 500 owed" on a credit card. */
export const balanceText = (a: Pick<AccountItem, 'type' | 'balance'>) =>
  a.type === 'credit_card' && a.balance < 0
    ? `${formatMoney(-a.balance)} owed`
    : formatMoney(a.balance);

export const accountDetail = (a: AccountItem) =>
  [ACCOUNT_TYPE_LABELS[a.type], a.institution, a.archived_at ? 'Archived' : null]
    .filter(Boolean)
    .join(' · ');

export function AccountRow({ account }: { account: AccountItem }) {
  const { colors } = useTheme();
  const detail = accountDetail(account);
  return (
    <Pressable
      onPress={() => router.push(accountHref(account.id))}
      accessibilityRole="button"
      accessibilityLabel={`${account.name}, ${detail}, ${balanceText(account)}`}
      className="min-h-[60px] flex-row items-center gap-md rounded-lg px-md py-sm active:bg-sunken"
    >
      <View className="flex-1 gap-xs">
        <ThemedText weight="semibold">{account.name}</ThemedText>
        <ThemedText variant="footnote" tone="muted">
          {detail}
        </ThemedText>
      </View>
      <ThemedText weight="semibold" className="shrink text-right">
        {balanceText(account)}
      </ThemedText>
      <Icon name="chevronRight" color={colors['ink-faint']} size={16} />
    </Pressable>
  );
}
