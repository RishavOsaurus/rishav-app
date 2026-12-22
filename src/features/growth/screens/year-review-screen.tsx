import { useState } from 'react';
import { View } from 'react-native';

import { Card } from '@/components/card';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/features/plan/components/task-form';
import { formatDate, yearOf } from '@/lib/calendar/format';
import { yearRange } from '@/lib/calendar/month';
import { useCalendar, type CalendarKind } from '@/lib/calendar/preference';
import { useToday } from '@/lib/use-today';

import { percentLabel } from '../domain/stats';
import { streakLabel } from '../domain/streaks';
import { RESOLUTION_STATUS_LABELS } from '../domain/types';
import { useYearReview } from '../hooks/use-growth';

/** A year at a glance: resolutions kept, goals finished, and habit consistency. */
export function YearReviewScreen() {
  const today = useToday();
  const cal = useCalendar();
  const thisYear = yearOf(today, cal);
  // The year shown, in the owner's calendar; switching calendars starts again at this year.
  const [chosen, setChosen] = useState<{ cal: CalendarKind; year: number } | null>(null);
  const year = chosen?.cal === cal ? chosen.year : thisYear;
  const setYear = (next: number) => setChosen({ cal, year: Math.min(thisYear, next) });
  const range = cal === 'bs' ? yearRange(year, 'bs') : null;
  const { data: review, isPending } = useYearReview(year, today, cal);

  const kept = review?.resolutions.filter((r) => r.status === 'kept').length ?? 0;

  return (
    <Screen>
      <View className="flex-row items-center justify-between">
        <IconButton icon="chevronLeft" label="Previous year" onPress={() => setYear(year - 1)} />
        <View className="items-center">
          <ThemedText variant="title" accessibilityRole="header">
            {String(year)}
          </ThemedText>
          {range ? (
            <ThemedText variant="caption" tone="muted">
              {`${formatDate(range.from, 'ad', 'dayMonthYear')} – ${formatDate(range.to, 'ad', 'dayMonthYear')}`}
            </ThemedText>
          ) : null}
        </View>
        <IconButton
          icon="chevronRight"
          label="Next year"
          disabled={year >= thisYear}
          onPress={() => setYear(year + 1)}
        />
      </View>

      {isPending || !review ? null : (
        <>
          <Card className="flex-row flex-wrap gap-y-lg">
            <Figure label="Resolutions kept" value={`${kept} of ${review.resolutions.length}`} />
            <Figure label="Goals achieved" value={String(review.achieved.length)} />
          </Card>

          <Section title="Resolutions">
            {review.resolutions.length === 0 ? (
              <ThemedText tone="muted">No resolutions for {year}.</ThemedText>
            ) : (
              review.resolutions.map((r) => (
                <Line
                  key={r.id}
                  title={r.title}
                  value={
                    r.status === 'open' && r.progress !== null
                      ? percentLabel(r.progress)
                      : RESOLUTION_STATUS_LABELS[r.status]
                  }
                />
              ))
            )}
          </Section>

          <Section title="Goals finished">
            {review.achieved.length + review.dropped.length === 0 ? (
              <ThemedText tone="muted">No goals finished in {year}.</ThemedText>
            ) : (
              <>
                {review.achieved.map((g) => (
                  <Line key={g.id} title={g.title} value="Achieved" />
                ))}
                {review.dropped.map((g) => (
                  <Line key={g.id} title={g.title} value="Dropped" />
                ))}
              </>
            )}
          </Section>

          <Section title="Habits">
            {review.habits.length === 0 ? (
              <ThemedText tone="muted">No habits in {year}.</ThemedText>
            ) : (
              review.habits.map((h) => (
                <Line
                  key={h.habit.id}
                  title={h.habit.name}
                  value={`${percentLabel(h.rate)} · best ${streakLabel(h.best, h.unit).replace(' streak', '')}`}
                />
              ))
            )}
          </Section>
        </>
      )}
    </Screen>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <View className="w-1/2 gap-xs pr-md" accessible accessibilityLabel={`${label}: ${value}`}>
      <ThemedText variant="footnote" tone="muted">
        {label}
      </ThemedText>
      <ThemedText variant="headline">{value}</ThemedText>
    </View>
  );
}

function Line({ title, value }: { title: string; value: string }) {
  return (
    <View
      className="min-h-[44px] flex-row items-center justify-between gap-md border-b border-border py-sm"
      accessible
      accessibilityLabel={`${title}: ${value}`}
    >
      <ThemedText className="flex-1">{title}</ThemedText>
      <ThemedText tone="muted">{value}</ThemedText>
    </View>
  );
}
