import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { IconButton } from '@/components/icon-button';
import { LinkRow } from '@/components/link-row';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/features/plan/components/task-form';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import { AccountForm } from '../components/account-form';
import { accountDetail, balanceText } from '../components/account-row';
import { CorrectBalance } from '../components/correct-balance';
import { TransactionList } from '../components/transaction-list';
import {
  AccountInUseError,
  createAccount,
  deleteAccount,
  setArchived,
  updateAccount,
} from '../data/accounts-repo';
import { amountText, formatSigned } from '../domain/amount';
import type { AccountData } from '../domain/schema';
import { useAccount, useTransactions } from '../hooks/use-money';
import { useDebtMovements } from '../hooks/use-planning';
import { accountEditHref, debtHref, newTransactionHref, transactionsHref } from '../routes';

const SHOWN = 20;

function Gone() {
  return (
    <Screen>
      <Card padded={false}>
        <EmptyState title="This account is gone" description="It may have been deleted." />
      </Card>
    </Screen>
  );
}

export function NewAccountScreen() {
  const create = usePlanWrite((db, data: AccountData) => createAccount(db, data));
  return (
    <Screen>
      <AccountForm
        submitLabel="Add account"
        defaults={{ name: '', type: 'bank', opening: '' }}
        onSubmit={async (data) => {
          await create.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

/** One account: its balance, adding to it, and what happened in it. Pen to edit. */
export function AccountScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: account, isPending } = useAccount(id);
  const { data: transactions = [] } = useTransactions({ accountId: id, limit: SHOWN + 1 });
  const { data: allMovements = [] } = useDebtMovements();
  const movements = allMovements.filter((m) => m.account_id === id);
  const today = useToday();
  const cal = useCalendar();

  if (isPending) return <Screen>{null}</Screen>;
  if (!account) return <Gone />;

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label={`Edit ${account.name}`}
              onPress={() => router.push(accountEditHref(id))}
            />
          ),
        }}
      />
      <View className="gap-xs">
        <ThemedText variant="title-2" accessibilityRole="header">
          {account.name}
        </ThemedText>
        <ThemedText tone="muted">{accountDetail(account)}</ThemedText>
        <ThemedText variant="large-title">{balanceText(account)}</ThemedText>
      </View>

      {account.archived_at ? null : (
        <View className="gap-sm">
          <View className="flex-row gap-sm">
            <Button
              title="Add expense"
              size="compact"
              className="flex-1"
              onPress={() => router.push(newTransactionHref('expense', id))}
            />
            <Button
              title="Transfer"
              variant="secondary"
              size="compact"
              className="flex-1"
              onPress={() => router.push(newTransactionHref('transfer', id))}
            />
          </View>
          <CorrectBalance account={account} />
        </View>
      )}

      {account.notes ? (
        <Section title="Notes">
          <ThemedText>{account.notes}</ThemedText>
        </Section>
      ) : null}

      {movements.length > 0 ? (
        <Section title="Borrowed, lent and repaid">
          <Card padded={false} className="p-xs">
            {movements.map((m) => (
              <LinkRow
                key={m.id}
                title={m.party}
                detail={`${m.repaid ? 'Paid back' : m.direction === 'owe' ? 'Borrowed' : 'Lent'} · ${relativeDayLabel(m.day, today, cal)}`}
                value={formatSigned(m.amount)}
                valueTone={m.amount > 0 ? 'accent' : 'default'}
                onPress={() => router.push(debtHref(m.debt_id))}
              />
            ))}
          </Card>
        </Section>
      ) : null}

      <Section title="Transactions">
        {transactions.length === 0 ? (
          <ThemedText tone="muted">Nothing here yet.</ThemedText>
        ) : (
          <TransactionList items={transactions.slice(0, SHOWN)} accountId={id} />
        )}
        {transactions.length > SHOWN ? (
          <Button
            title="All transactions"
            variant="outline"
            onPress={() => router.push(transactionsHref(id))}
          />
        ) : null}
      </Section>
    </Screen>
  );
}

export function EditAccountScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: account, isPending } = useAccount(id);
  const save = usePlanWrite((db, data: AccountData) => updateAccount(db, id, data));
  const archive = usePlanWrite((db, on: boolean) => setArchived(db, id, on));
  const remove = usePlanWrite((db) => deleteAccount(db, id));

  if (isPending) return <Screen>{null}</Screen>;
  if (!account) return <Gone />;

  const archived = account.archived_at !== null;
  const failed = (error: unknown) =>
    Alert.alert(
      'Not changed',
      error instanceof AccountInUseError ? error.message : 'Something went wrong. Try again.',
    );
  const confirmDelete = () =>
    Alert.alert(`Delete ${account.name}?`, 'This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await remove.mutateAsync(undefined);
            router.dismiss(2);
          } catch (error) {
            failed(error);
          }
        },
      },
    ]);

  return (
    <Screen>
      <AccountForm
        submitLabel="Save changes"
        defaults={{
          name: account.name,
          type: account.type,
          institution: account.institution,
          opening: amountText(account.opening_balance),
          notes: account.notes,
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
      <View className="gap-sm">
        <Button
          title={archived ? 'Use this account again' : 'Archive account'}
          variant="outline"
          onPress={async () => {
            try {
              await archive.mutateAsync(!archived);
              router.back();
            } catch (error) {
              failed(error);
            }
          }}
        />
        {archived ? null : (
          <ThemedText variant="footnote" tone="muted" className="text-center">
            Archiving hides it when you add things. Its history stays.
          </ThemedText>
        )}
        <Button title="Delete account" variant="destructive" onPress={confirmDelete} />
      </View>
    </Screen>
  );
}
