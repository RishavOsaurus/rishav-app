import { useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { View } from 'react-native';

import { ChoicePills } from '@/components/choice-pills';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { monthDays } from '@/lib/calendar/month';

import { MonthSwitcher } from '../components/month-switcher';
import { TransactionList } from '../components/transaction-list';
import { categoryInfo } from '../domain/categories';
import { categoriesOf, matches } from '../domain/describe';
import { ENTRY_TYPES, TYPE_LABELS, type TransactionType } from '../domain/types';
import { useAccounts, useMonthBack, useOwnCategories, useTransactions } from '../hooks/use-money';

/** The most rows drawn at once; a search that finds more asks for more words. */
const MOST = 200;

/** Everything, a month at a time. Searching looks through every month. */
export function AllTransactionsScreen() {
  const params = useLocalSearchParams<{ accountId?: string }>();
  const [text, setText] = useState('');
  const [back, setBack] = useState(0);
  const [type, setType] = useState<TransactionType | ''>('');
  const [accountId, setAccountId] = useState(params.accountId ?? '');
  const [category, setCategory] = useState('');
  const month = useMonthBack(back);
  const { data: accounts = [] } = useAccounts();
  const own = useOwnCategories();

  const query = useDeferredValue(text).trim();
  const days = monthDays(month);
  const range = query === '' ? { from: days[0], to: days[days.length - 1] } : {};
  const { data, isPending } = useTransactions({
    ...range,
    accountId: accountId || null,
    type: type || null,
  });

  const roots = new Map<string, string>();
  for (const tx of data ?? []) {
    for (const info of categoriesOf(tx, own.byId)) roots.set(info.root, info.rootName);
  }
  // A chosen category stays listed even in a month without it.
  if (category && !roots.has(category)) {
    const isKey = !own.byId.has(category);
    const info = categoryInfo(
      { category: isKey ? category : null, category_id: isKey ? null : category },
      own.byId,
    );
    if (info) roots.set(category, info.rootName);
  }
  const found = (data ?? []).filter(
    (tx) =>
      (category === '' || categoriesOf(tx, own.byId).some((c) => c.root === category)) &&
      (query === '' || matches(tx, own.byId, query)),
  );

  return (
    <Screen>
      <TextField
        label="Search"
        value={text}
        onChangeText={setText}
        placeholder="Who, category, tag, notes or amount"
        returnKeyType="search"
        clearButtonMode="while-editing"
        autoCorrect={false}
      />
      <View className="gap-md">
        <ChoicePills
          label="Type"
          scroll
          value={type}
          onChange={setType}
          choices={[
            { value: '', label: 'All types' },
            ...[...ENTRY_TYPES, 'adjustment' as const].map((t) => ({
              value: t,
              label: TYPE_LABELS[t],
            })),
          ]}
        />
        {accounts.length > 1 ? (
          <ChoicePills
            label="Account"
            scroll
            value={accountId}
            onChange={setAccountId}
            choices={[
              { value: '', label: 'All accounts' },
              ...accounts.map((a) => ({ value: a.id, label: a.name })),
            ]}
          />
        ) : null}
        {roots.size > 0 ? (
          <ChoicePills
            label="Category"
            scroll
            value={category}
            onChange={setCategory}
            choices={[
              { value: '', label: 'All categories' },
              ...[...roots].map(([value, label]) => ({ value, label })),
            ]}
          />
        ) : null}
      </View>

      {query === '' ? <MonthSwitcher month={month} back={back} onChange={setBack} /> : null}

      {isPending ? null : found.length === 0 ? (
        <ThemedText tone="muted" className="text-center" accessibilityLiveRegion="polite">
          {query === '' ? 'Nothing for this month.' : 'Nothing matches that.'}
        </ThemedText>
      ) : (
        <TransactionList items={found.slice(0, MOST)} accountId={accountId || undefined} />
      )}
      {found.length > MOST ? (
        <ThemedText variant="footnote" tone="muted" className="text-center">
          {`Showing the newest ${MOST} of ${found.length}. Search or filter to narrow it down.`}
        </ThemedText>
      ) : null}
    </Screen>
  );
}
