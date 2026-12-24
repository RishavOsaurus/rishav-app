import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Fab, FAB_CLEARANCE } from '@/components/fab';
import { Icon } from '@/components/icon';
import { Screen } from '@/components/screen';
import { TabHeader } from '@/components/tab-header';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/features/plan/components/task-form';
import { useTheme } from '@/theme';

import { AccountRow } from '../components/account-row';
import { MonthFigures } from '../components/month-figures';
import { MonthSwitcher } from '../components/month-switcher';
import { PlanningLinks } from '../components/planning-links';
import { SpendingList } from '../components/spending-list';
import { TransactionList } from '../components/transaction-list';
import { formatMoney } from '../domain/amount';
import { countsInTotal, totalBalance } from '../domain/totals';
import { useAccounts, useMonthBack, useMonthMoney, useTransactions } from '../hooks/use-money';
import { categoriesHref, newAccountHref, newTransactionHref, transactionsHref } from '../routes';

/** The Money tab: what there is, how the month is going, and where it went. */
export function MoneyScreen() {
  const { colors } = useTheme();
  const [back, setBack] = useState(0);
  const [showArchived, setShowArchived] = useState(false);
  const month = useMonthBack(back);
  const { data: accounts, isPending } = useAccounts();
  const { summary, empty: nothing, isPending: monthPending } = useMonthMoney(month);
  const { data: latest = [] } = useTransactions({ limit: 5 });

  if (isPending || !accounts) {
    return (
      <Screen edges={['top']}>
        <TabHeader title="Money" />
      </Screen>
    );
  }
  if (accounts.length === 0) {
    return (
      <Screen edges={['top']}>
        <TabHeader title="Money" />
        <Card padded={false}>
          <EmptyState
            title="No money tracked yet"
            description="Start with the places you keep money: cash, a bank account, eSewa. Then add what comes in and goes out."
            icon={<Icon name="money" color={colors['ink-muted']} size={28} />}
          >
            <Button title="Add an account" onPress={() => router.push(newAccountHref)} />
          </EmptyState>
        </Card>
      </Screen>
    );
  }

  const shown = accounts.filter(countsInTotal);
  const empty = accounts.filter((a) => !countsInTotal(a));
  return (
    <View className="flex-1 bg-canvas">
      <Screen edges={['top']}>
        <TabHeader title="Money" />

        <View
          accessible
          accessibilityLabel={`Total balance ${formatMoney(totalBalance(accounts))}`}
          className="gap-xs"
        >
          <ThemedText variant="subhead" tone="muted">
            Total balance
          </ThemedText>
          <ThemedText variant="large-title">{formatMoney(totalBalance(accounts))}</ThemedText>
        </View>

        <Card className="gap-lg">
          <MonthSwitcher month={month} back={back} onChange={setBack} />
          {monthPending ? null : nothing ? (
            <ThemedText tone="muted" className="text-center">
              Nothing added for this month.
            </ThemedText>
          ) : (
            <MonthFigures summary={summary} />
          )}
        </Card>

        {summary.byCategory.length > 0 ? (
          <Section title="Where it went">
            <SpendingList items={summary.byCategory} />
          </Section>
        ) : null}

        <Section title="Accounts">
          <Card padded={false} className="p-xs">
            {shown.map((a) => (
              <AccountRow key={a.id} account={a} />
            ))}
            {showArchived ? empty.map((a) => <AccountRow key={a.id} account={a} />) : null}
          </Card>
          {empty.length > 0 ? (
            <Button
              title={showArchived ? 'Hide archived' : `Show archived (${empty.length})`}
              variant="ghost"
              onPress={() => setShowArchived(!showArchived)}
            />
          ) : null}
          <Button
            title="Add an account"
            variant="outline"
            onPress={() => router.push(newAccountHref)}
          />
        </Section>

        <PlanningLinks />

        {latest.length > 0 ? (
          <Section title="Latest">
            <TransactionList items={latest} />
            <Button
              title="All transactions"
              variant="outline"
              onPress={() => router.push(transactionsHref())}
            />
          </Section>
        ) : null}

        <Button
          title="Your categories"
          variant="ghost"
          onPress={() => router.push(categoriesHref)}
        />
        <View style={{ height: FAB_CLEARANCE }} />
      </Screen>
      <Fab label="Add a transaction" onPress={() => router.push(newTransactionHref())} />
    </View>
  );
}
