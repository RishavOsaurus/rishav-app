import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChoicePills } from '@/components/choice-pills';
import { EmptyState } from '@/components/empty-state';
import {
  FormAmount,
  FormChoice,
  FormDay,
  FormOptionalDay,
  FormSection,
  FormSwitch,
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
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { formatDate } from '@/lib/calendar/format';
import { monthTitle } from '@/lib/calendar/month';
import { useCalendar } from '@/lib/calendar/preference';
import { confirmDelete } from '@/lib/confirm';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { FormCategory } from '../components/form-category';
import { createBudget, deleteBudget, updateBudget, type BudgetItem } from '../data/budgets-repo';
import { amountText, formatMoney } from '../domain/amount';
import { budgetHistory, leftText, type BudgetState } from '../domain/budgets';
import { budgetInputSchema, type BudgetData, type BudgetInput } from '../domain/planning-schema';
import { useOwnCategories } from '../hooks/use-money';
import { useAllLines, useBudgets } from '../hooks/use-planning';
import { budgetFormHref } from '../routes';

const periodText = (s: BudgetState, cal: 'ad' | 'bs') =>
  s.month
    ? monthTitle(s.month)
    : `${formatDate(s.range.from, cal, 'dayMonth')} to ${formatDate(s.range.to, cal, 'dayMonth')}`;

export function BudgetsScreen() {
  const { colors } = useTheme();
  const cal = useCalendar();
  const { data: budgets, isPending } = useBudgets();
  const header = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <IconButton icon="add" label="New budget" onPress={() => router.push(budgetFormHref())} />
        ),
      }}
    />
  );
  if (isPending || !budgets) return <Screen>{header}</Screen>;
  if (budgets.length === 0) {
    return (
      <Screen>
        {header}
        <Card padded={false}>
          <EmptyState
            title="No budgets yet"
            description="Set a limit for a month, for everything or for one category. The app tells you when you’re getting close."
            icon={<Icon name="money" color={colors['ink-muted']} size={28} />}
          >
            <Button title="Set a budget" onPress={() => router.push(budgetFormHref())} />
          </EmptyState>
        </Card>
      </Screen>
    );
  }
  return (
    <Screen>
      {header}
      <Card padded={false} className="p-xs">
        {budgets.map((b) => (
          <LinkRow
            key={b.id}
            title={b.name}
            detail={`${periodText(b, cal)} · ${formatMoney(b.spent)} of ${formatMoney(b.limit)}`}
            value={leftText(b)}
            valueTone={b.level === 'over' ? 'danger' : 'default'}
            onPress={() => router.push(budgetFormHref(b.id))}
          >
            <ProgressBar value={b.spent / b.limit} label={b.name} />
          </LinkRow>
        ))}
      </Card>
    </Screen>
  );
}

/** Set a budget, or change one and see how its past months went. */
export function BudgetFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data: budgets } = useBudgets();
  if (!budgets) return <Screen>{null}</Screen>;
  const existing = budgets.find((b) => b.id === id);
  if (id && !existing) return <Gone what="budget" />;
  return <BudgetForm existing={existing} />;
}

const ALERTS = [
  { value: '', label: 'Never' },
  { value: '50', label: 'At 50%' },
  { value: '80', label: 'At 80%' },
  { value: '90', label: 'At 90%' },
] as const;

function BudgetForm({ existing }: { existing?: BudgetItem }) {
  const today = useToday();
  const cal = useCalendar();
  const b = existing?.budget;
  const save = usePlanWrite(async (db, data: BudgetData) => {
    if (b) await updateBudget(db, b.id, data);
    else await createBudget(db, data);
  });
  const remove = usePlanWrite(async (db) => {
    if (b) await deleteBudget(db, b.id);
  });
  const form = useAppForm(
    budgetInputSchema,
    {
      category: b?.category ?? b?.category_id ?? null,
      amount: b ? amountText(b.amount) : '',
      period: b?.period ?? 'month',
      calendar: b?.calendar ?? cal,
      start_day: b?.start_day ?? today,
      end_day: b?.end_day ?? null,
      rollover: b?.rollover === 1,
      alert_percent: b ? b.alert_percent : 80,
    } satisfies BudgetInput,
    async (data) => {
      await save.mutateAsync(data);
      router.back();
    },
  );
  const { control, setValue } = form;
  const v = useWatch({ control }) as BudgetInput;
  const overall = v.category === null || v.category === undefined;

  return (
    <Screen>
      <Stack.Screen options={{ title: existing ? existing.name : 'New budget' }} />
      <FormAmount control={control} name="amount" label="Limit (NPR)" />
      <FormSection title="For">
        <Button
          title="All spending"
          variant={overall ? 'secondary' : 'outline'}
          accessibilityState={{ selected: overall }}
          onPress={() => setValue('category', null)}
        />
      </FormSection>
      <FormCategory control={control} name="category" direction="expense" />
      <FormChoice
        control={control}
        name="period"
        label="How long"
        choices={[
          { value: 'month', label: 'Every month' },
          { value: 'custom', label: 'Between two days' },
        ]}
      />
      {v.period === 'custom' ? (
        <View>
          <FormDay control={control} name="start_day" label="First day" />
          <FormOptionalDay control={control} name="end_day" label="Last day" />
        </View>
      ) : (
        <>
          <FormChoice
            control={control}
            name="calendar"
            label="Months"
            choices={[
              { value: 'bs', label: 'Nepali months' },
              { value: 'ad', label: 'English months' },
            ]}
          />
          <FormSwitch
            control={control}
            name="rollover"
            label="Carry over what’s left"
            hint="Money you don’t spend is added to the next month."
          />
        </>
      )}
      <FormSection title="Warn me">
        <ChoicePills
          label="Warn me"
          value={v.alert_percent ? String(v.alert_percent) : ''}
          onChange={(p) => setValue('alert_percent', p === '' ? null : Number(p))}
          choices={ALERTS}
        />
      </FormSection>
      <SaveButton
        title={existing ? 'Save changes' : 'Set budget'}
        state={form.formState}
        onPress={form.save}
      />
      {existing ? (
        <>
          <PastMonths item={existing} />
          <Button
            title="Delete budget"
            variant="destructive"
            onPress={() =>
              confirmDelete('Delete this budget?', 'Your transactions stay.', async () => {
                await remove.mutateAsync(undefined);
                router.back();
              })
            }
          />
        </>
      ) : null}
    </Screen>
  );
}

function PastMonths({ item }: { item: BudgetItem }) {
  const cal = useCalendar();
  const today = useToday();
  const own = useOwnCategories();
  const { data: lines } = useAllLines();
  if (!lines) return null;
  const months = budgetHistory(item.budget, lines, own.byId, today).slice(-6).reverse();
  return (
    <FormSection title="How it went">
      <Card className="gap-md">
        {months.map((m) => (
          <View
            key={m.range.from}
            accessible
            accessibilityLabel={`${periodText(m, cal)}: ${formatMoney(m.spent)} of ${formatMoney(m.limit)}, ${leftText(m)}`}
            className="flex-row flex-wrap items-baseline justify-between gap-x-md"
          >
            <ThemedText>{periodText(m, cal)}</ThemedText>
            <ThemedText weight="semibold" tone={m.level === 'over' ? 'danger' : 'default'}>
              {`${formatMoney(m.spent)} of ${formatMoney(m.limit)}`}
            </ThemedText>
          </View>
        ))}
      </Card>
    </FormSection>
  );
}
