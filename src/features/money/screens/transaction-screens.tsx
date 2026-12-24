import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Receipt } from '@/features/documents/components/receipt';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { tagsText } from '@/lib/tags';
import { useToday } from '@/lib/use-today';

import { TransactionForm } from '../components/transaction-form';
import { listBudgetStates } from '../data/budgets-repo';
import {
  createTransaction,
  deleteTransaction,
  partsOf,
  updateTransaction,
  type TransactionItem,
} from '../data/transactions-repo';
import { amountText, formatSigned } from '../domain/amount';
import { leftText, newlyPassed } from '../domain/budgets';
import type { TransactionData } from '../domain/schema';
import { ENTRY_TYPES, type EntryType } from '../domain/types';
import { useAccounts, useTransaction, useTransactions } from '../hooks/use-money';
import { newAccountHref } from '../routes';

const isEntry = (type: string | undefined): type is EntryType =>
  (ENTRY_TYPES as readonly string[]).includes(type ?? '');
const categoryOf = (tx: TransactionItem) => tx.category ?? tx.category_id;
const recentCategories = (list: readonly TransactionItem[]) => [
  ...new Set(list.map(categoryOf).filter((c): c is string => c !== null)),
];

export function NewTransactionScreen() {
  const params = useLocalSearchParams<{ type?: string; accountId?: string }>();
  const today = useToday();
  const { data: accounts } = useAccounts();
  const { data: latest } = useTransactions({ limit: 50 });
  const create = usePlanWrite(async (db, data: TransactionData) => {
    const before = data.type === 'expense' ? await listBudgetStates(db, today) : [];
    await createTransaction(db, data);
    return data.type === 'expense' ? newlyPassed(before, await listBudgetStates(db, today)) : [];
  });

  if (!accounts || !latest) return <Screen>{null}</Screen>;
  const active = accounts.filter((a) => a.archived_at === null);
  if (active.length === 0) {
    return (
      <Screen>
        <Card padded={false}>
          <EmptyState
            title="Add an account first"
            description="Every amount belongs to one: cash, a bank account or a wallet."
          >
            <Button title="Add an account" onPress={() => router.replace(newAccountHref)} />
          </EmptyState>
        </Card>
      </Screen>
    );
  }
  // The account it was opened from, or the one used last.
  const preferred = [params.accountId, latest[0]?.account_id];
  const account =
    preferred.map((id) => active.find((a) => a.id === id)).find((a) => a) ?? active[0];

  return (
    <Screen>
      <TransactionForm
        accounts={active}
        recent={recentCategories(latest)}
        submitLabel="Save"
        defaults={{
          type: isEntry(params.type) ? params.type : 'expense',
          amount: '',
          account_id: account.id,
          to_account_id: null,
          day: today,
          category: null,
          party: null,
          notes: null,
          tags: '',
          splits: [],
        }}
        onSubmit={async (data) => {
          const passed = await create.mutateAsync(data);
          router.back();
          if (passed.length > 0) {
            Alert.alert(
              passed.some((b) => b.level === 'over') ? 'Over your budget' : 'Close to your budget',
              passed.map((b) => `${b.name}: ${leftText(b)}`).join('\n'),
            );
          }
        }}
      />
    </Screen>
  );
}

export function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: tx, isPending } = useTransaction(id);
  const { data: accounts } = useAccounts();
  const { data: latest } = useTransactions({ limit: 50 });
  const save = usePlanWrite((db, data: TransactionData) => updateTransaction(db, id, data));
  const remove = usePlanWrite((db) => deleteTransaction(db, id));

  if (isPending || !accounts || !latest) return <Screen>{null}</Screen>;
  if (!tx) {
    return (
      <Screen>
        <Card padded={false}>
          <EmptyState title="This one is gone" description="It may have been deleted." />
        </Card>
      </Screen>
    );
  }

  const confirmDelete = () =>
    Alert.alert('Delete this?', 'Balances and totals change back.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await remove.mutateAsync(undefined);
            router.back();
          } catch {
            Alert.alert('Not deleted', 'Something went wrong. Try again.');
          }
        },
      },
    ]);

  return (
    <Screen>
      {isEntry(tx.type) ? (
        <TransactionForm
          accounts={accounts.filter(
            (a) => a.archived_at === null || a.id === tx.account_id || a.id === tx.to_account_id,
          )}
          recent={recentCategories(latest)}
          submitLabel="Save changes"
          defaults={{
            type: tx.type,
            amount: amountText(tx.amount),
            account_id: tx.account_id,
            to_account_id: tx.to_account_id,
            day: tx.day,
            category: categoryOf(tx),
            party: tx.party,
            notes: tx.notes,
            tags: tagsText(tx.tags),
            splits: partsOf(tx).map((p) => ({
              category: p.category ?? p.category_id,
              amount: amountText(p.amount),
            })),
          }}
          onSubmit={async (data) => {
            await save.mutateAsync(data);
            router.back();
          }}
        />
      ) : (
        <Card className="gap-sm">
          <ThemedText variant="title-2">{formatSigned(tx.amount)}</ThemedText>
          <ThemedText tone="muted">
            {`You corrected the balance of ${tx.account_name}. Delete this to undo it.`}
          </ThemedText>
        </Card>
      )}
      <Receipt txId={id} documentId={tx.document_id} />
      <Button title="Delete" variant="destructive" onPress={confirmDelete} />
    </Screen>
  );
}
