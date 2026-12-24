import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { FormAmount, FormChoice, FormDay, FormSection, FormText } from '@/components/form/fields';
import { SaveButton } from '@/components/form/save-button';
import { useAppForm } from '@/components/form/use-app-form';
import { Gone } from '@/components/gone';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { LinkRow } from '@/components/link-row';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { usePeople } from '@/features/people/hooks/use-people';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { useCalendar } from '@/lib/calendar/preference';
import { confirmDelete } from '@/lib/confirm';
import type { LocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { accountChoices } from '../components/account-choices';
import { DebtForm } from '../components/debt-form';
import {
  addRepayment,
  createDebt,
  deleteDebt,
  deleteRepayment,
  updateDebt,
  type DebtItem,
} from '../data/debts-repo';
import { amountText, formatMoney } from '../domain/amount';
import {
  percentText,
  repaymentInputSchema,
  type DebtData,
  type RepaymentData,
} from '../domain/planning-schema';
import type { DebtDirection, RepaymentRow } from '../domain/types';
import { useAccounts } from '../hooks/use-money';
import { useDebt, useDebts, useRepayments } from '../hooks/use-planning';
import { debtEditHref, debtHref, newDebtHref, repayHref } from '../routes';

function dueText(debt: DebtItem, today: LocalDate, cal: 'ad' | 'bs') {
  if (debt.closed_at) return 'All paid back';
  if (!debt.due_day) return 'No due day';
  const day = relativeDayLabel(debt.due_day, today, cal);
  return debt.due_day < today ? `Was due ${day}` : `Due ${day}`;
}

export function DebtsScreen() {
  const { colors } = useTheme();
  const today = useToday();
  const cal = useCalendar();
  const { data: debts, isPending } = useDebts();
  const header = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <IconButton icon="add" label="New debt" onPress={() => router.push(newDebtHref)} />
        ),
      }}
    />
  );
  if (isPending || !debts) return <Screen>{header}</Screen>;
  if (debts.length === 0) {
    return (
      <Screen>
        {header}
        <Card padded={false}>
          <EmptyState
            title="Nothing owed or lent"
            description="Keep track of money you borrowed or lent, and what’s been paid back."
            icon={<Icon name="person" color={colors['ink-muted']} size={28} />}
          >
            <Button title="Add one" onPress={() => router.push(newDebtHref)} />
          </EmptyState>
        </Card>
      </Screen>
    );
  }
  const open = debts.filter((d) => !d.closed_at);
  const closed = debts.filter((d) => d.closed_at);
  const side = (direction: DebtDirection) => open.filter((d) => d.direction === direction);
  const rows = (list: readonly DebtItem[]) => (
    <Card padded={false} className="p-xs">
      {list.map((d) => (
        <LinkRow
          key={d.id}
          title={d.party}
          detail={dueText(d, today, cal)}
          value={formatMoney(d.closed_at ? d.amount : d.outstanding)}
          onPress={() => router.push(debtHref(d.id))}
        />
      ))}
    </Card>
  );
  const total = (list: readonly DebtItem[]) =>
    formatMoney(list.reduce((sum, d) => sum + d.outstanding, 0));
  return (
    <Screen>
      {header}
      {(['owe', 'lent'] as const).map((direction) => {
        const list = side(direction);
        if (list.length === 0) return null;
        const title = direction === 'owe' ? 'You owe' : 'Owed to you';
        return (
          <FormSection key={direction} title={`${title} · ${total(list)}`}>
            {rows(list)}
          </FormSection>
        );
      })}
      {closed.length > 0 ? <FormSection title="All paid back">{rows(closed)}</FormSection> : null}
    </Screen>
  );
}

const usePersonChoices = () => {
  const { data = [] } = usePeople();
  return data.map((p) => ({ value: p.id, label: p.name }));
};

export function NewDebtScreen() {
  const today = useToday();
  const { data: accounts } = useAccounts();
  const people = usePersonChoices();
  const create = usePlanWrite((db, data: DebtData) => createDebt(db, data));
  if (!accounts) return <Screen>{null}</Screen>;
  return (
    <Screen>
      <DebtForm
        accounts={accountChoices(accounts)}
        people={people}
        submitLabel="Save"
        defaults={{
          direction: 'owe',
          person_id: null,
          party: '',
          amount: '',
          day: today,
          due_day: null,
          interest: '',
          account_id: null,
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

/** One debt: what's left, and everything paid back. Pen to edit. */
export function DebtScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const cal = useCalendar();
  const { data: debt, isPending } = useDebt(id);
  const { data: repayments = [] } = useRepayments(id);
  const remove = usePlanWrite((db, row: RepaymentRow) => deleteRepayment(db, row));
  if (isPending) return <Screen>{null}</Screen>;
  if (!debt) return <Gone what="debt" />;
  const owe = debt.direction === 'owe';
  const paid = debt.amount - debt.outstanding;

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label="Edit this debt"
              onPress={() => router.push(debtEditHref(id))}
            />
          ),
        }}
      />
      <View className="gap-sm">
        <ThemedText variant="title-2" accessibilityRole="header">
          {owe ? `You owe ${debt.party}` : `${debt.party} owes you`}
        </ThemedText>
        <ThemedText variant="large-title">{formatMoney(debt.outstanding)}</ThemedText>
        <ProgressBar
          value={paid / debt.amount}
          label={`${formatMoney(paid)} of ${formatMoney(debt.amount)} paid back`}
        />
        <ThemedText tone="muted">
          {`${formatMoney(paid)} of ${formatMoney(debt.amount)} paid back`}
        </ThemedText>
        <ThemedText tone="muted">
          {[
            dueText(debt, today, cal),
            debt.interest_bp ? `${percentText(debt.interest_bp)}% interest a year` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </ThemedText>
      </View>
      {debt.closed_at ? null : (
        <Button
          title={owe ? 'Add a repayment' : 'Add money paid back'}
          size="lg"
          onPress={() => router.push(repayHref(id))}
        />
      )}
      {debt.notes ? (
        <FormSection title="Notes">
          <ThemedText>{debt.notes}</ThemedText>
        </FormSection>
      ) : null}
      <FormSection title="Paid back so far">
        {repayments.length === 0 ? (
          <ThemedText tone="muted">Nothing yet.</ThemedText>
        ) : (
          <Card padded={false} className="p-xs">
            {repayments.map((r) => (
              <LinkRow
                key={r.id}
                title={formatMoney(r.amount + r.interest)}
                detail={[
                  relativeDayLabel(r.day, today, cal),
                  r.interest > 0 ? `${formatMoney(r.interest)} of it interest` : null,
                  r.notes,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onPress={() =>
                  confirmDelete(
                    'Remove this payment?',
                    'The debt and your balance change back.',
                    () => remove.mutateAsync(r),
                    'Remove',
                  )
                }
              />
            ))}
          </Card>
        )}
      </FormSection>
    </Screen>
  );
}

export function RepayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: debt, isPending } = useDebt(id);
  const { data: accounts } = useAccounts();
  if (isPending || !accounts) return <Screen>{null}</Screen>;
  if (!debt) return <Gone what="debt" />;
  return <RepayForm debt={debt} accounts={accountChoices(accounts, [debt.account_id])} />;
}

function RepayForm({
  debt,
  accounts,
}: {
  debt: DebtItem;
  accounts: readonly { value: string; label: string }[];
}) {
  const today = useToday();
  const schema = useMemo(() => repaymentInputSchema(today), [today]);
  const add = usePlanWrite((db, data: RepaymentData) => addRepayment(db, debt.id, data));
  const owe = debt.direction === 'owe';
  const form = useAppForm(
    schema,
    {
      amount: amountText(debt.outstanding),
      interest: '',
      day: today,
      account_id: debt.account_id,
      notes: null,
    },
    async (data) => {
      await add.mutateAsync(data);
      router.back();
    },
  );
  return (
    <Screen>
      <FormAmount
        control={form.control}
        name="amount"
        label="Paid off the debt (NPR)"
        hint={`${formatMoney(debt.outstanding)} is left.`}
      />
      <FormAmount
        control={form.control}
        name="interest"
        label="Interest on top (NPR, optional)"
        hint={owe ? 'Only this part counts as spending.' : 'Only this part counts as income.'}
      />
      <FormChoice
        control={form.control}
        name="account_id"
        label={owe ? 'Paid from' : 'Received in'}
        none="None of my accounts"
        choices={accounts}
      />
      <FormDay control={form.control} name="day" label="Day" past />
      <FormText control={form.control} name="notes" label="Notes (optional)" />
      <SaveButton title="Save" state={form.formState} onPress={form.save} />
    </Screen>
  );
}

export function EditDebtScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: debt, isPending } = useDebt(id);
  const { data: accounts } = useAccounts();
  const people = usePersonChoices();
  const save = usePlanWrite((db, data: DebtData) => updateDebt(db, id, data));
  const remove = usePlanWrite((db) => deleteDebt(db, id));
  if (isPending || !accounts) return <Screen>{null}</Screen>;
  if (!debt) return <Gone what="debt" />;
  return (
    <Screen>
      <DebtForm
        accounts={accountChoices(accounts, [debt.account_id])}
        people={people}
        submitLabel="Save changes"
        defaults={{
          direction: debt.direction,
          person_id: debt.person_id,
          party: debt.party,
          amount: amountText(debt.amount),
          day: debt.day,
          due_day: debt.due_day,
          interest: percentText(debt.interest_bp),
          account_id: debt.account_id,
          notes: debt.notes,
          remind: debt.remind === 1,
          remind_before: debt.remind_before,
          alert_style: debt.alert_style,
          remind_time: debt.remind_time,
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
      <Button
        title="Delete debt"
        variant="destructive"
        onPress={() =>
          confirmDelete(
            'Delete this debt?',
            'Its repayments go too, and your balances change back.',
            async () => {
              await remove.mutateAsync(undefined);
              router.dismiss(2);
            },
          )
        }
      />
    </Screen>
  );
}
