import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ChoicePills } from '@/components/choice-pills';
import { EmptyState } from '@/components/empty-state';
import { FormSection } from '@/components/form/fields';
import { LinkRow } from '@/components/link-row';
import { ThemedText } from '@/components/themed-text';
import { MonthSwitcher } from '@/features/money/components/month-switcher';
import { useMonthBack } from '@/features/money/hooks/use-money';
import { formatDate, yearOf } from '@/lib/calendar/format';
import { inMonth, monthDays } from '@/lib/calendar/month';
import { useCalendar } from '@/lib/calendar/preference';
import { matchesWords } from '@/lib/search';
import { readList } from '@/lib/tags';
import { useToday } from '@/lib/use-today';

import type { BookmarkItem, NoteItem } from '../data/vault-repo';
import { domainOf } from '../domain/schema';
import {
  monthOverview,
  moodLabel,
  noteTitle,
  periodStart,
  periodTitle,
  preview,
} from '../domain/text';
import type { CollectionKind, JournalRow, MemoryRow } from '../domain/types';
import { useCollections } from '../hooks/use-vault';
import {
  bookmarkHref,
  collectionHref,
  entryHref,
  memoryHref,
  newEntryHref,
  noteHref,
} from '../routes';
import { entryHeading } from './journal-screens';

const Nothing = ({ children }: { children: string }) => (
  <ThemedText tone="muted" className="text-center">
    {children}
  </ThemedText>
);

/** All, favourites, a collection or the archive. */
function CollectionPills({
  kind,
  value,
  onChange,
  extra,
}: {
  kind: CollectionKind;
  value: string;
  onChange: (value: string) => void;
  extra: { value: string; label: string }[];
}) {
  const { data: collections = [] } = useCollections(kind);
  const chosen = collections.find((c) => c.id === value);
  if (collections.length === 0 && extra.length === 0) return null;
  return (
    <View className="gap-sm">
      <ChoicePills
        label="Show"
        scroll
        value={value}
        onChange={onChange}
        choices={[
          { value: '', label: 'All' },
          ...collections.map((c) => ({ value: c.id, label: c.name })),
          ...extra,
        ]}
      />
      {chosen ? (
        <Button
          title={`Rename or delete ${chosen.name}`}
          variant="ghost"
          onPress={() => router.push(collectionHref(kind, chosen.id))}
        />
      ) : null}
    </View>
  );
}

export function NotesView({ notes, query }: { notes: readonly NoteItem[]; query: string }) {
  const [show, setShow] = useState('');
  if (notes.length === 0) {
    return (
      <Card padded={false}>
        <EmptyState title="No notes yet" description="Lists, ideas, things to remember." />
      </Card>
    );
  }
  const has = (test: (n: NoteItem) => boolean) => notes.some(test);
  const found = notes.filter(
    (n) =>
      (show === 'archived' ? n.archived_at !== null : query !== '' || n.archived_at === null) &&
      (show === '' ||
        show === 'archived' ||
        (show === 'favourites' ? n.favourite === 1 : n.collection_id === show)) &&
      (query === '' ||
        matchesWords([n.title, n.body, n.collection_name, ...readList(n.tags)], query)),
  );
  return (
    <>
      <CollectionPills
        kind="notes"
        value={show}
        onChange={setShow}
        extra={[
          ...(has((n) => n.favourite === 1) ? [{ value: 'favourites', label: 'Favourites' }] : []),
          ...(has((n) => n.archived_at !== null) ? [{ value: 'archived', label: 'Archived' }] : []),
        ]}
      />
      {found.length === 0 ? (
        <Nothing>Nothing here.</Nothing>
      ) : (
        <Card padded={false} className="p-xs">
          {found.map((n) => (
            <LinkRow
              key={n.id}
              icon={n.pinned ? 'pinFilled' : n.favourite ? 'starFilled' : undefined}
              title={noteTitle(n)}
              detail={
                [n.collection_name, n.title ? preview(n.body) : null, n.archived_at && 'Archived']
                  .filter(Boolean)
                  .join(' · ') || null
              }
              onPress={() => router.push(noteHref(n.id))}
            />
          ))}
        </Card>
      )}
    </>
  );
}

export function JournalView({ entries, query }: { entries: readonly JournalRow[]; query: string }) {
  const today = useToday();
  const cal = useCalendar();
  const [back, setBack] = useState(0);
  const month = useMonthBack(back);
  const row = (e: JournalRow) => (
    <LinkRow
      key={e.id}
      title={entryHeading(e, cal)}
      detail={[moodLabel(e.mood), e.title, preview(e.body)].filter(Boolean).join(' · ') || null}
      onPress={() => router.push(entryHref(e.id))}
    />
  );
  if (query !== '') {
    const found = entries.filter((e) =>
      matchesWords([e.title, e.body, moodLabel(e.mood), ...readList(e.tags)], query),
    );
    return found.length === 0 ? (
      <Nothing>Nothing here.</Nothing>
    ) : (
      <Card padded={false} className="p-xs">
        {found.map(row)}
      </Card>
    );
  }

  const todays = entries.find((e) => e.kind === 'day' && e.day === today);
  const daily = entries.filter(
    (e) => (e.kind === 'day' || e.kind === 'custom') && inMonth(e.day, month),
  );
  const overview = monthOverview(daily);
  const first = monthDays(month)[0];
  const lookBack = (kind: 'month' | 'year') => {
    const day = first ? periodStart(kind, first, cal) : null;
    if (!day) return null;
    const existing = entries.find((e) => e.kind === kind && e.calendar === cal && e.day === day);
    const name = periodTitle(kind, day, cal);
    return (
      <Button
        title={existing ? `Read your look back on ${name}` : `Look back on ${name}`}
        variant="outline"
        onPress={() => router.push(existing ? entryHref(existing.id) : newEntryHref({ kind, day }))}
      />
    );
  };
  return (
    <>
      <Button
        title={todays ? 'Read today’s entry' : 'Write about today'}
        size="lg"
        onPress={() => router.push(todays ? entryHref(todays.id) : newEntryHref())}
      />
      <Card className="gap-md">
        <MonthSwitcher month={month} back={back} onChange={setBack} />
        <ThemedText tone="muted" className="text-center">
          {overview.days === 0
            ? 'Nothing written this month.'
            : [`${overview.days === 1 ? '1 day' : `${overview.days} days`} written`, overview.moods]
                .filter(Boolean)
                .join(' · ')}
        </ThemedText>
      </Card>
      {daily.length > 0 ? (
        <Card padded={false} className="p-xs">
          {daily.map(row)}
        </Card>
      ) : null}
      <View className="gap-sm">
        {lookBack('month')}
        {lookBack('year')}
      </View>
    </>
  );
}

/** The newest first, a year at a time. */
export function MemoriesView({
  memories,
  query,
}: {
  memories: readonly MemoryRow[];
  query: string;
}) {
  const cal = useCalendar();
  if (memories.length === 0) {
    return (
      <Card padded={false}>
        <EmptyState
          title="No memories yet"
          description="Trips, firsts, big days: with who was there and where."
        />
      </Card>
    );
  }
  const found = memories.filter(
    (m) =>
      query === '' ||
      matchesWords([m.title, m.description, m.location, ...readList(m.tags)], query),
  );
  const years = new Map<number, MemoryRow[]>();
  for (const m of found) {
    const year = yearOf(m.day, cal);
    years.set(year, [...(years.get(year) ?? []), m]);
  }
  if (found.length === 0) return <Nothing>Nothing here.</Nothing>;
  return [...years].map(([year, list]) => (
    <FormSection key={year} title={String(year)}>
      <Card padded={false} className="p-xs">
        {list.map((m) => (
          <LinkRow
            key={m.id}
            title={m.title}
            detail={[formatDate(m.day, cal, 'dayMonth'), m.location].filter(Boolean).join(' · ')}
            onPress={() => router.push(memoryHref(m.id))}
          />
        ))}
      </Card>
    </FormSection>
  ));
}

export function BookmarksView({
  bookmarks,
  query,
}: {
  bookmarks: readonly BookmarkItem[];
  query: string;
}) {
  const [show, setShow] = useState('');
  if (bookmarks.length === 0) {
    return (
      <Card padded={false}>
        <EmptyState title="No bookmarks yet" description="Web pages worth coming back to." />
      </Card>
    );
  }
  const found = bookmarks.filter(
    (b) =>
      (show === '' || b.collection_id === show) &&
      (query === '' ||
        matchesWords(
          [b.title, b.url, b.description, b.notes, b.collection_name, ...readList(b.tags)],
          query,
        )),
  );
  return (
    <>
      <CollectionPills kind="bookmarks" value={show} onChange={setShow} extra={[]} />
      {found.length === 0 ? (
        <Nothing>Nothing here.</Nothing>
      ) : (
        <Card padded={false} className="p-xs">
          {found.map((b) => (
            <LinkRow
              key={b.id}
              title={b.title ?? domainOf(b.url)}
              detail={[b.title ? domainOf(b.url) : null, b.collection_name, b.description]
                .filter(Boolean)
                .join(' · ')}
              onPress={() => router.push(bookmarkHref(b.id))}
            />
          ))}
        </Card>
      )}
    </>
  );
}
