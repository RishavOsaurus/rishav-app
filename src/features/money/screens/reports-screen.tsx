import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Card } from '@/components/card';
import { FormSection } from '@/components/form/fields';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { yearOf } from '@/lib/calendar/format';
import { monthTitle, yearRange } from '@/lib/calendar/month';
import { useCalendar } from '@/lib/calendar/preference';
import { addDays } from '@/lib/time';
import { useToday } from '@/lib/use-today';

import { MonthFigures } from '../components/month-figures';
import { SpendingList } from '../components/spending-list';
import { YearChart } from '../components/year-chart';
import { formatMoney } from '../domain/amount';
import { duesUntil, isActive } from '../domain/bills';
import { yearReport } from '../domain/reports';
import { useOwnCategories } from '../hooks/use-money';
import { useAllLines, useBills, useWorth } from '../hooks/use-planning';

/** A year in the owner's calendar: what came in, what went out, and what it's all worth. */
export function ReportsScreen() {
  const cal = useCalendar();
  const today = useToday();
  const [back, setBack] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const own = useOwnCategories();
  const { data: lines } = useAllLines();
  const { data: worth } = useWorth();
  const { data: bills = [] } = useBills();
  const year = yearOf(today, cal) - back;

  const report = useMemo(
    () => (lines && worth ? yearReport(year, cal, lines, worth, own.byId, today) : null),
    [lines, worth, year, cal, own.byId, today],
  );
  const before = useMemo(
    () => (lines && worth ? yearReport(year - 1, cal, lines, worth, own.byId, today) : null),
    [lines, worth, year, cal, own.byId, today],
  );
  if (!report || !before) return <Screen>{null}</Screen>;

  const { months, total } = report;
  const month = months.find((m) => m.month.month === picked) ?? months[months.length - 1];
  const nothing = total.income === 0 && total.spending === 0;
  const billsAYear = bills
    .filter((b) => isActive(b) && b.type === 'expense')
    .reduce((sum, b) => sum + duesUntil(b, addDays(today, 364)).length * b.amount, 0);
  const change = (label: string, now: number, then: number) =>
    then === 0
      ? null
      : `${label} was ${formatMoney(then)} in ${year - 1}${now === then ? ', the same' : now > then ? ', so it went up' : ', so it went down'}.`;

  return (
    <Screen>
      <View className="flex-row items-center justify-between">
        <IconButton
          icon="chevronLeft"
          label="Previous year"
          disabled={!yearRange(year - 1, cal)}
          onPress={() => {
            setBack(back + 1);
            setPicked(null);
          }}
        />
        <ThemedText variant="title-2" accessibilityRole="header" accessibilityLiveRegion="polite">
          {String(year)}
        </ThemedText>
        <IconButton
          icon="chevronRight"
          label="Next year"
          disabled={back === 0}
          onPress={() => {
            setBack(back - 1);
            setPicked(null);
          }}
        />
      </View>

      {nothing || !month ? (
        <ThemedText tone="muted" className="text-center">
          Nothing added for this year.
        </ThemedText>
      ) : (
        <>
          <FormSection title="Whole year">
            <Card className="gap-md">
              <MonthFigures summary={total} />
              {report.savingsRate !== null ? (
                <ThemedText tone="muted">
                  {report.savingsRate >= 0
                    ? `You kept ${report.savingsRate}% of what came in.`
                    : 'You spent more than came in.'}
                </ThemedText>
              ) : null}
              {[
                change('Income', total.income, before.total.income),
                change('Spending', total.spending, before.total.spending),
              ].map((text) =>
                text ? (
                  <ThemedText key={text} variant="footnote" tone="muted">
                    {text}
                  </ThemedText>
                ) : null,
              )}
            </Card>
          </FormSection>

          <FormSection title="Month by month">
            <Card className="gap-lg">
              <YearChart months={months} selected={month.month.month} onSelect={setPicked} />
              <ThemedText variant="headline">{monthTitle(month.month)}</ThemedText>
              <MonthFigures summary={month} />
            </Card>
          </FormSection>

          {total.byCategory.length > 0 ? (
            <FormSection title="Where it went this year">
              <SpendingList items={total.byCategory} />
            </FormSection>
          ) : null}
        </>
      )}

      {billsAYear > 0 && back === 0 ? (
        <FormSection title="Bills">
          <ThemedText>
            {`Your bills come to ${formatMoney(billsAYear)} over the next year.`}
          </ThemedText>
        </FormSection>
      ) : null}

      {months.length > 0 ? (
        <FormSection title="Net worth at the end of each month">
          <ThemedText variant="footnote" tone="muted">
            Your accounts, plus what you’re owed, less what you owe.
          </ThemedText>
          <Card className="gap-md">
            {[...months].reverse().map((m) => (
              <View
                key={m.month.month}
                accessible
                accessibilityLabel={`${monthTitle(m.month)} ${formatMoney(m.netWorth)}`}
                className="flex-row flex-wrap items-baseline justify-between gap-x-md"
              >
                <ThemedText tone="muted">{monthTitle(m.month)}</ThemedText>
                <ThemedText weight="semibold">{formatMoney(m.netWorth)}</ThemedText>
              </View>
            ))}
          </Card>
        </FormSection>
      ) : null}
    </Screen>
  );
}
