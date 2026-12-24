import { router } from 'expo-router';

import { Card } from '@/components/card';
import { LinkRow } from '@/components/link-row';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { useCalendar } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import { formatMoney } from '../domain/amount';
import { isActive } from '../domain/bills';
import { useBills, useBudgets, useDebts, useSavingsGoals } from '../hooks/use-planning';
import { billsHref, budgetsHref, debtsHref, reportsHref, savingsHref } from '../routes';

/** The way to bills, budgets, savings, debts and reports, each with how it stands. */
export function PlanningLinks() {
  const today = useToday();
  const cal = useCalendar();
  const { data: bills = [] } = useBills();
  const { data: budgets = [] } = useBudgets();
  const { data: goals = [] } = useSavingsGoals();
  const { data: debts = [] } = useDebts();

  const next = bills.find(isActive);
  const over = budgets.filter((b) => b.level === 'over').length;
  const close = budgets.filter((b) => b.level === 'warn').length;
  const live = goals.filter((g) => !g.archived_at);
  const saved = live.reduce((sum, g) => sum + g.saved, 0);
  const owed = (direction: 'owe' | 'lent') =>
    debts.filter((d) => d.direction === direction).reduce((sum, d) => sum + d.outstanding, 0);

  const debtText = [
    owed('owe') > 0 ? `You owe ${formatMoney(owed('owe'))}` : null,
    owed('lent') > 0 ? `${formatMoney(owed('lent'))} owed to you` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card padded={false} className="p-xs">
      <LinkRow
        icon="repeat"
        title="Bills"
        detail={
          next
            ? `${next.name} · ${relativeDayLabel(next.next_due, today, cal)}`
            : 'Rent, subscriptions, salary'
        }
        onPress={() => router.push(billsHref)}
      />
      <LinkRow
        icon="flag"
        title="Budgets"
        detail={
          budgets.length === 0
            ? 'Limits for a month or a category'
            : over > 0
              ? `${over} over the limit`
              : close > 0
                ? `${close} close to the limit`
                : 'All within the limit'
        }
        onPress={() => router.push(budgetsHref)}
      />
      <LinkRow
        icon="goal"
        title="Savings"
        detail={live.length > 0 ? `${formatMoney(saved)} set aside` : 'Save up for something'}
        onPress={() => router.push(savingsHref)}
      />
      <LinkRow
        icon="person"
        title="Owed and lent"
        detail={debtText || 'Money you borrowed or lent'}
        onPress={() => router.push(debtsHref)}
      />
      <LinkRow
        icon="calendar"
        title="Reports"
        detail="Your year, month by month"
        onPress={() => router.push(reportsHref)}
      />
    </Card>
  );
}
