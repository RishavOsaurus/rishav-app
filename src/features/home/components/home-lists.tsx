import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LinkRow } from '@/components/link-row';
import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { DocumentList } from '@/features/documents/components/document-list';
import { useDocuments } from '@/features/documents/hooks/use-documents';
import { listAllReminders, reminderHref } from '@/features/links/all-reminders';
import { formatMoney } from '@/features/money/domain/amount';
import { leftText } from '@/features/money/domain/budgets';
import { useBudgets } from '@/features/money/hooks/use-planning';
import { budgetFormHref, budgetsHref } from '@/features/money/routes';
import { TaskRow } from '@/features/plan/components/task-row';
import { groupUpcoming, relativeDayLabel } from '@/features/plan/domain/grouping';
import { useOpenTasks, usePlanQuery } from '@/features/plan/hooks/use-plan';
import { useToggleTask } from '@/features/plan/hooks/use-toggle-task';
import { moodLabel, noteTitle, preview } from '@/features/vault/domain/text';
import { useJournal, useNotes } from '@/features/vault/hooks/use-vault';
import { entryHref, noteHref } from '@/features/vault/routes';
import { entryHeading } from '@/features/vault/screens/journal-screens';
import { useCalendar } from '@/lib/calendar/preference';
import { addDays, toLocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';

const FEW = 3;
const TASKS = 5;
const DAYS_AHEAD = 7;

/** A titled block with a way to the rest. */
function Block({ title, all, children }: { title: string; all?: Href; children: ReactNode }) {
  return (
    <View className="gap-sm">
      <View className="flex-row items-center justify-between">
        <ThemedText variant="headline" accessibilityRole="header" className="shrink">
          {title}
        </ThemedText>
        {all ? (
          <Button
            title="See all"
            variant="ghost"
            size="compact"
            accessibilityLabel={`See all, ${title}`}
            onPress={() => router.navigate(all)}
          />
        ) : null}
      </View>
      {children}
    </View>
  );
}

// These blocks stay out of the way until they have something to show.

export function HomeUpcoming() {
  const today = useToday();
  const { data: open = [] } = useOpenTasks();
  const toggle = useToggleTask();
  const last = addDays(today, DAYS_AHEAD);
  const tasks = groupUpcoming(open, today)
    .days.filter((d) => d.date <= last)
    .flatMap((d) => d.tasks);
  if (tasks.length === 0) return null;
  return (
    <Block title="Next 7 days" all="/plan">
      {tasks.slice(0, TASKS).map((t) => (
        <TaskRow key={t.id} task={t} onToggle={toggle} />
      ))}
    </Block>
  );
}

const nextReminders = async (...args: Parameters<typeof listAllReminders>) =>
  (await listAllReminders(...args)).sort((a, b) => a.fire_at.localeCompare(b.fire_at));

export function HomeReminders({ now }: { now: Date }) {
  const today = useToday();
  const cal = useCalendar();
  const { data = [] } = usePlanQuery(['home-reminders', today], (db) =>
    nextReminders(db, new Date()),
  );
  // Today's tasks have their own block; listing them twice only adds noise.
  const { data: open = [] } = useOpenTasks();
  const listed = new Set(open.filter((t) => t.due_date && t.due_date <= today).map((t) => t.id));
  // The list is read once; those that have gone off since drop out here.
  const next = data
    .filter((r) => Date.parse(r.fire_at) > now.getTime() && !listed.has(r.task_id))
    .slice(0, FEW);
  if (next.length === 0) return null;
  return (
    <Block title="Next reminders">
      <Card padded={false} className="p-xs">
        {next.map((r) => {
          const at = new Date(r.fire_at);
          const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
          const href = reminderHref(r);
          return (
            <LinkRow
              key={r.id}
              icon={r.style === 'alarm' ? 'alarm' : 'bell'}
              title={r.title}
              detail={`${relativeDayLabel(toLocalDate(at), today, cal)}, ${time}`}
              onPress={() => {
                if (href) router.push(href);
              }}
            />
          );
        })}
      </Card>
    </Block>
  );
}

const URGENCY = { over: 0, warn: 1, ok: 2 } as const;

export function HomeBudgets() {
  const { data: budgets = [] } = useBudgets();
  if (budgets.length === 0) return null;
  const closest = [...budgets].sort((a, b) => URGENCY[a.level] - URGENCY[b.level]).slice(0, FEW);
  return (
    <Block title="Budgets" all={budgetsHref}>
      <Card padded={false} className="p-xs">
        {closest.map((b) => (
          <LinkRow
            key={b.id}
            title={b.name}
            detail={`${formatMoney(b.spent)} of ${formatMoney(b.limit)}`}
            value={leftText(b)}
            valueTone={b.level === 'over' ? 'danger' : 'default'}
            onPress={() => router.push(budgetFormHref(b.id))}
          >
            <ProgressBar value={b.spent / b.limit} label={b.name} />
          </LinkRow>
        ))}
      </Card>
    </Block>
  );
}

const newest = <T extends { updated_at: string }>(list: readonly T[]) =>
  [...list].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, FEW);

export function HomeDocuments() {
  const { data = [] } = useDocuments();
  const recent = newest(data.filter((d) => d.archived_at === null));
  if (recent.length === 0) return null;
  return (
    <Block title="Recent documents" all="/documents">
      <DocumentList items={recent} />
    </Block>
  );
}

export function HomeNotes() {
  const { data = [] } = useNotes();
  const recent = newest(data.filter((n) => n.archived_at === null));
  if (recent.length === 0) return null;
  return (
    <Block title="Recent notes" all="/vault">
      <Card padded={false} className="p-xs">
        {recent.map((n) => (
          <LinkRow
            key={n.id}
            title={noteTitle(n)}
            detail={(n.title && preview(n.body)) || null}
            onPress={() => router.push(noteHref(n.id))}
          />
        ))}
      </Card>
    </Block>
  );
}

export function HomeJournal() {
  const cal = useCalendar();
  const { data = [] } = useJournal();
  const recent = data.slice(0, FEW);
  if (recent.length === 0) return null;
  return (
    <Block title="Recent journal entries" all="/vault">
      <Card padded={false} className="p-xs">
        {recent.map((e) => (
          <LinkRow
            key={e.id}
            title={entryHeading(e, cal)}
            // The words stay in the journal: Home is what others see over a shoulder.
            detail={[moodLabel(e.mood), e.title].filter(Boolean).join(' · ') || null}
            onPress={() => router.push(entryHref(e.id))}
          />
        ))}
      </Card>
    </Block>
  );
}
