import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { FormSection } from '@/components/form/fields';
import { Gone } from '@/components/gone';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { LinkRow } from '@/components/link-row';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { describeRecurrence } from '@/features/plan/domain/recurrence';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { useCalendar } from '@/lib/calendar/preference';
import { confirmDelete, tryOrTell } from '@/lib/confirm';
import { addDays, type LocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { accountChoices } from '../components/account-choices';
import { BillForm } from '../components/bill-form';
import { NeedsAccount } from '../components/needs-account';
import { PayBill } from '../components/pay-bill';
import { TransactionList } from '../components/transaction-list';
import {
  createBill,
  deleteBill,
  setBillPaused,
  updateBill,
  type BillItem,
} from '../data/bills-repo';
import { amountText, formatMoney } from '../domain/amount';
import { duesUntil, isActive, isFinished } from '../domain/bills';
import { ruleOf, type BillData, type BillInput } from '../domain/planning-schema';
import { useAccounts, useTransactions } from '../hooks/use-money';
import { useBill, useBills } from '../hooks/use-planning';
import { billEditHref, billHref, newBillHref } from '../routes';

const signed = (bill: BillItem) =>
  `${bill.type === 'income' ? '+' : ''}${formatMoney(bill.amount)}`;

/** "Overdue since…", "Due today", or the day. */
function dueText(bill: BillItem, today: LocalDate, cal: 'ad' | 'bs') {
  if (bill.paused_at) return 'Paused';
  if (isFinished(bill)) return 'Finished';
  const day = relativeDayLabel(bill.next_due, today, cal);
  return bill.next_due < today ? `Was due ${day}` : `Due ${day}`;
}

export function BillsScreen() {
  const { colors } = useTheme();
  const today = useToday();
  const cal = useCalendar();
  const { data: bills, isPending } = useBills();
  const header = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <IconButton icon="add" label="New bill" onPress={() => router.push(newBillHref)} />
        ),
      }}
    />
  );
  if (isPending || !bills) return <Screen>{header}</Screen>;
  if (bills.length === 0) {
    return (
      <Screen>
        {header}
        <Card padded={false}>
          <EmptyState
            title="No bills yet"
            description="Rent, internet, subscriptions, your salary: anything that repeats. You get a reminder, and one tap records it."
            icon={<Icon name="repeat" color={colors['ink-muted']} size={28} />}
          >
            <Button title="Add a bill" onPress={() => router.push(newBillHref)} />
          </EmptyState>
        </Card>
      </Screen>
    );
  }

  const active = bills.filter(isActive);
  const rest = bills.filter((b) => !isActive(b));
  // The next 30 days, so weekly and yearly bills compare fairly.
  const until = addDays(today, 29);
  const soon = (type: BillItem['type']) =>
    active
      .filter((b) => b.type === type)
      .reduce((sum, b) => sum + duesUntil(b, until).length * b.amount, 0);
  const rows = (list: readonly BillItem[]) => (
    <Card padded={false} className="p-xs">
      {list.map((b) => (
        <LinkRow
          key={b.id}
          title={b.name}
          detail={dueText(b, today, cal)}
          value={signed(b)}
          valueTone={b.type === 'income' ? 'accent' : 'default'}
          onPress={() => router.push(billHref(b.id))}
        />
      ))}
    </Card>
  );

  return (
    <Screen>
      {header}
      {active.length > 0 ? (
        <>
          <Card className="gap-xs">
            <ThemedText variant="subhead" tone="muted">
              To pay in the next 30 days
            </ThemedText>
            <ThemedText variant="title">{formatMoney(soon('expense'))}</ThemedText>
            {soon('income') > 0 ? (
              <ThemedText tone="muted">{`${formatMoney(soon('income'))} coming in`}</ThemedText>
            ) : null}
          </Card>
          {rows(active)}
        </>
      ) : null}
      {rest.length > 0 ? <FormSection title="Paused or finished">{rows(rest)}</FormSection> : null}
    </Screen>
  );
}

export function NewBillScreen() {
  const cal = useCalendar();
  const today = useToday();
  const { data: accounts } = useAccounts();
  const create = usePlanWrite((db, data: BillData) => createBill(db, data));
  if (!accounts) return <Screen>{null}</Screen>;
  const choices = accountChoices(accounts);
  if (choices.length === 0) return <NeedsAccount />;
  return (
    <Screen>
      <BillForm
        accounts={choices}
        submitLabel="Add bill"
        defaults={{
          name: '',
          type: 'expense',
          amount: '',
          account_id: choices[0].value,
          to_account_id: null,
          category: null,
          recurrence: {
            kind: 'monthly',
            interval: 1,
            ...(cal === 'bs' ? { calendar: 'bs' as const } : {}),
          },
          next_due: today,
          end_day: null,
          notes: null,
          remind: true,
          remind_before: 1,
          alert_style: 'notification',
          remind_time: '09:00',
        }}
        onSubmit={async (data) => {
          await create.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

/** One bill: when it's due, paying it, and what was paid before. Pen to edit. */
export function BillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const cal = useCalendar();
  const { data: bill, isPending } = useBill(id);
  const { data: paid = [] } = useTransactions({ billId: id, limit: 24 });
  const pause = usePlanWrite((db, on: boolean) => setBillPaused(db, id, on));
  if (isPending) return <Screen>{null}</Screen>;
  if (!bill) return <Gone what="bill" />;

  const where =
    bill.type === 'transfer'
      ? `${bill.account_name} to ${bill.to_account_name}`
      : bill.account_name;
  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label={`Edit ${bill.name}`}
              onPress={() => router.push(billEditHref(id))}
            />
          ),
        }}
      />
      <View className="gap-xs">
        <ThemedText variant="title-2" accessibilityRole="header">
          {bill.name}
        </ThemedText>
        <ThemedText variant="large-title">{formatMoney(bill.amount)}</ThemedText>
        <ThemedText tone="muted">{dueText(bill, today, cal)}</ThemedText>
        <ThemedText tone="muted">
          {`${describeRecurrence(ruleOf(bill.recurrence))} · ${where}`}
        </ThemedText>
      </View>

      {isActive(bill) ? (
        // A new key per due day: the form starts fresh for the next one.
        <PayBill key={bill.next_due} bill={bill} />
      ) : null}
      {isFinished(bill) ? null : (
        <Button
          title={bill.paused_at ? 'Resume' : 'Pause'}
          variant="outline"
          onPress={() => void tryOrTell(() => pause.mutateAsync(!bill.paused_at))}
        />
      )}
      {bill.notes ? (
        <FormSection title="Notes">
          <ThemedText>{bill.notes}</ThemedText>
        </FormSection>
      ) : null}
      <FormSection title="Recorded so far">
        {paid.length === 0 ? (
          <ThemedText tone="muted">Nothing yet.</ThemedText>
        ) : (
          <TransactionList items={paid} />
        )}
      </FormSection>
    </Screen>
  );
}

export function EditBillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: bill, isPending } = useBill(id);
  const { data: accounts } = useAccounts();
  const save = usePlanWrite((db, data: BillData) => updateBill(db, id, data));
  const remove = usePlanWrite((db) => deleteBill(db, id));
  if (isPending || !accounts) return <Screen>{null}</Screen>;
  if (!bill) return <Gone what="bill" />;
  return (
    <Screen>
      <BillForm
        accounts={accountChoices(accounts, [bill.account_id, bill.to_account_id])}
        submitLabel="Save changes"
        defaults={
          {
            name: bill.name,
            type: bill.type,
            amount: amountText(bill.amount),
            account_id: bill.account_id,
            to_account_id: bill.to_account_id,
            category: bill.category ?? bill.category_id,
            recurrence: ruleOf(bill.recurrence),
            next_due: bill.next_due,
            end_day: bill.end_day,
            notes: bill.notes,
            remind: bill.remind === 1,
            remind_before: bill.remind_before,
            alert_style: bill.alert_style,
            remind_time: bill.remind_time,
          } satisfies BillInput
        }
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
      <Button
        title="Delete bill"
        variant="destructive"
        onPress={() =>
          confirmDelete(`Delete ${bill.name}?`, 'What you already recorded stays.', async () => {
            await remove.mutateAsync(undefined);
            router.dismiss(2);
          })
        }
      />
    </Screen>
  );
}
