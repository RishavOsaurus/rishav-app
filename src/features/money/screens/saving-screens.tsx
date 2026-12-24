import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import {
  FormAmount,
  FormChoice,
  FormDay,
  FormOptionalDay,
  FormSection,
  FormText,
} from '@/components/form/fields';
import { SaveButton } from '@/components/form/save-button';
import { useAppForm } from '@/components/form/use-app-form';
import { Gone } from '@/components/gone';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { LinkRow } from '@/components/link-row';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { formatDate } from '@/lib/calendar/format';
import { useCalendar } from '@/lib/calendar/preference';
import { confirmDelete, tryOrTell } from '@/lib/confirm';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { accountChoices } from '../components/account-choices';
import {
  addContribution,
  createSavingsGoal,
  deleteContribution,
  deleteSavingsGoal,
  setSavingsArchived,
  updateSavingsGoal,
  type SavingsItem,
} from '../data/savings-repo';
import { amountText, formatMoney, formatSigned } from '../domain/amount';
import {
  contributionInputSchema,
  savingsGoalInputSchema,
  type ContributionData,
  type SavingsGoalData,
  type SavingsGoalInput,
} from '../domain/planning-schema';
import { monthlyNeed, percentOf } from '../domain/savings';
import type { ContributionRow } from '../domain/types';
import { useAccounts } from '../hooks/use-money';
import { useContributions, useSavingsGoal, useSavingsGoals } from '../hooks/use-planning';
import { newSavingHref, savingEditHref, savingHref } from '../routes';

const progress = (g: SavingsItem) => `${formatMoney(g.saved)} of ${formatMoney(g.target_amount)}`;

export function SavingsScreen() {
  const { colors } = useTheme();
  const { data: goals, isPending } = useSavingsGoals();
  const [archived, setArchived] = useState(false);
  const header = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <IconButton
            icon="add"
            label="New savings goal"
            onPress={() => router.push(newSavingHref)}
          />
        ),
      }}
    />
  );
  if (isPending || !goals) return <Screen>{header}</Screen>;
  if (goals.length === 0) {
    return (
      <Screen>
        {header}
        <Card padded={false}>
          <EmptyState
            title="Nothing to save for yet"
            description="A laptop, a trip, an emergency fund. Note what you set aside and watch it grow."
            icon={<Icon name="goal" color={colors['ink-muted']} size={28} />}
          >
            <Button title="Add a savings goal" onPress={() => router.push(newSavingHref)} />
          </EmptyState>
        </Card>
      </Screen>
    );
  }
  const live = goals.filter((g) => !g.archived_at);
  const old = goals.filter((g) => g.archived_at);
  return (
    <Screen>
      {header}
      <Card padded={false} className="p-xs">
        {(archived ? goals : live).map((g) => (
          <LinkRow
            key={g.id}
            title={g.name}
            detail={g.archived_at ? `${progress(g)} · Archived` : progress(g)}
            value={g.finished_at ? 'Reached' : `${percentOf(g.saved, g.target_amount)}%`}
            valueTone={g.finished_at ? 'accent' : 'default'}
            onPress={() => router.push(savingHref(g.id))}
          >
            <ProgressBar value={g.saved / g.target_amount} label={g.name} />
          </LinkRow>
        ))}
      </Card>
      {old.length > 0 ? (
        <Button
          title={archived ? 'Hide archived' : `Show archived (${old.length})`}
          variant="ghost"
          onPress={() => setArchived(!archived)}
        />
      ) : null}
    </Screen>
  );
}

function SavingForm({
  defaults,
  submitLabel,
  onSubmit,
}: {
  defaults: SavingsGoalInput;
  submitLabel: string;
  onSubmit: (data: SavingsGoalData) => Promise<unknown>;
}) {
  const { data: accounts = [] } = useAccounts();
  const form = useAppForm(savingsGoalInputSchema, defaults, onSubmit);
  const focusRef = useFocusAfterOpen(defaults.name === '');
  return (
    <View className="gap-2xl">
      <FormText
        control={form.control}
        name="name"
        label="What for"
        placeholder="e.g. New laptop"
        ref={focusRef}
        autoCapitalize="sentences"
      />
      <FormAmount control={form.control} name="target_amount" label="How much (NPR)" />
      <FormOptionalDay control={form.control} name="target_day" label="Target day" />
      <FormChoice
        control={form.control}
        name="account_id"
        label="Where you keep it"
        none="Nowhere special"
        choices={accountChoices(accounts, [defaults.account_id])}
      />
      <FormText control={form.control} name="notes" label="Notes (optional)" multiline />
      <SaveButton title={submitLabel} state={form.formState} onPress={form.save} />
    </View>
  );
}

export function NewSavingScreen() {
  const create = usePlanWrite((db, data: SavingsGoalData) => createSavingsGoal(db, data));
  return (
    <Screen>
      <SavingForm
        submitLabel="Add savings goal"
        defaults={{ name: '', target_amount: '', target_day: null, account_id: null, notes: null }}
        onSubmit={async (data) => {
          await create.mutateAsync(data);
          router.back();
        }}
      />
    </Screen>
  );
}

export function SavingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const cal = useCalendar();
  const { data: goal, isPending } = useSavingsGoal(id);
  const { data: contributions = [] } = useContributions(id);
  const remove = usePlanWrite((db, row: ContributionRow) => deleteContribution(db, row));
  const archive = usePlanWrite((db, on: boolean) => setSavingsArchived(db, id, on));
  if (isPending) return <Screen>{null}</Screen>;
  if (!goal) return <Gone what="savings goal" />;
  const need = monthlyNeed(goal.target_amount, goal.saved, goal.target_day, today);

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label={`Edit ${goal.name}`}
              onPress={() => router.push(savingEditHref(id))}
            />
          ),
        }}
      />
      <View className="gap-sm">
        <ThemedText variant="title-2" accessibilityRole="header">
          {goal.name}
        </ThemedText>
        <ThemedText variant="large-title">{formatMoney(goal.saved)}</ThemedText>
        <ProgressBar value={goal.saved / goal.target_amount} label={progress(goal)} />
        <ThemedText tone="muted">
          {goal.finished_at
            ? `You reached ${formatMoney(goal.target_amount)}.`
            : `${percentOf(goal.saved, goal.target_amount)}% of ${formatMoney(goal.target_amount)}`}
        </ThemedText>
        {goal.target_day ? (
          <ThemedText tone="muted">
            {[
              `By ${formatDate(goal.target_day, cal, 'dayMonthYear')}`,
              need ? `about ${formatMoney(need)} a month` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </ThemedText>
        ) : null}
        {goal.account_name ? (
          <ThemedText tone="muted">{`Kept in ${goal.account_name}`}</ThemedText>
        ) : null}
      </View>
      {goal.archived_at ? null : (
        // A fresh form after each one saved.
        <ContributionForm key={contributions.length} goal={goal} />
      )}
      {goal.notes ? (
        <FormSection title="Notes">
          <ThemedText>{goal.notes}</ThemedText>
        </FormSection>
      ) : null}
      <FormSection title="Set aside so far">
        {contributions.length === 0 ? (
          <ThemedText tone="muted">Nothing yet.</ThemedText>
        ) : (
          <Card padded={false} className="p-xs">
            {contributions.map((c) => (
              <LinkRow
                key={c.id}
                title={formatSigned(c.amount)}
                detail={[relativeDayLabel(c.day, today, cal), c.notes].filter(Boolean).join(' · ')}
                onPress={() =>
                  confirmDelete(
                    'Remove this?',
                    'The goal’s total changes back.',
                    () => remove.mutateAsync(c),
                    'Remove',
                  )
                }
              />
            ))}
          </Card>
        )}
      </FormSection>
      <Button
        title={goal.archived_at ? 'Use this goal again' : 'Archive'}
        variant="outline"
        onPress={() => void tryOrTell(() => archive.mutateAsync(!goal.archived_at))}
      />
    </Screen>
  );
}

function ContributionForm({ goal }: { goal: SavingsItem }) {
  const today = useToday();
  const schema = useMemo(() => contributionInputSchema(today, goal.saved), [today, goal.saved]);
  const add = usePlanWrite((db, data: ContributionData) => addContribution(db, goal.id, data));
  const form = useAppForm(schema, { amount: '', out: false, day: today, notes: null }, (data) =>
    add.mutateAsync(data),
  );
  const submit = (out: boolean) => {
    form.setValue('out', out);
    form.save();
  };
  return (
    <Card className="gap-md">
      <FormAmount control={form.control} name="amount" label="Amount (NPR)" />
      <FormDay control={form.control} name="day" label="Day" past />
      <Button
        title="Set aside"
        loading={form.formState.isSubmitting}
        onPress={() => submit(false)}
      />
      {goal.saved > 0 ? (
        <Button
          title="Take out"
          variant="ghost"
          disabled={form.formState.isSubmitting}
          onPress={() => submit(true)}
        />
      ) : null}
      <ThemedText variant="footnote" tone="muted">
        This only keeps count. To move real money, add a transfer.
      </ThemedText>
    </Card>
  );
}

export function EditSavingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: goal, isPending } = useSavingsGoal(id);
  const save = usePlanWrite((db, data: SavingsGoalData) => updateSavingsGoal(db, id, data));
  const remove = usePlanWrite((db) => deleteSavingsGoal(db, id));
  if (isPending) return <Screen>{null}</Screen>;
  if (!goal) return <Gone what="savings goal" />;
  return (
    <Screen>
      <SavingForm
        submitLabel="Save changes"
        defaults={{
          name: goal.name,
          target_amount: amountText(goal.target_amount),
          target_day: goal.target_day,
          account_id: goal.account_id,
          notes: goal.notes,
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
      <Button
        title="Delete savings goal"
        variant="destructive"
        onPress={() =>
          confirmDelete(`Delete ${goal.name}?`, 'Your accounts don’t change.', async () => {
            await remove.mutateAsync(undefined);
            router.dismiss(2);
          })
        }
      />
    </Screen>
  );
}
