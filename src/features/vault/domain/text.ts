import { yearOf } from '@/lib/calendar/format';
import { monthDays, monthOf, monthTitle, yearRange } from '@/lib/calendar/month';
import type { CalendarKind } from '@/lib/calendar/preference';
import type { LocalDate } from '@/lib/time';

import { plainText } from './markdown';
import type { JournalKind, JournalRow, NoteRow } from './types';

export function noteTitle(note: Pick<NoteRow, 'title' | 'body'>): string {
  const first = note.title || plainText(note.body);
  return first ? (first.length > 80 ? `${first.slice(0, 79).trimEnd()}…` : first) : 'Empty note';
}

/** A line or two of the text, for lists. */
export function preview(body: string, length = 100): string {
  const text = plainText(body);
  return text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text;
}

export const MOODS = [
  { value: 1, label: 'Awful' },
  { value: 2, label: 'Low' },
  { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' },
  { value: 5, label: 'Great' },
] as const;
export const moodLabel = (mood: number | null) =>
  MOODS.find((m) => m.value === mood)?.label ?? null;

/** Days written, and how the days felt in words: "3 good, 1 low". */
export function monthOverview(entries: readonly Pick<JournalRow, 'day' | 'kind' | 'mood'>[]) {
  const daily = entries.filter((e) => e.kind === 'day' || e.kind === 'custom');
  const moods = [...MOODS]
    .reverse()
    .map((m) => ({ label: m.label, count: daily.filter((e) => e.mood === m.value).length }))
    .filter((m) => m.count > 0)
    .map((m) => `${m.count} ${m.label.toLowerCase()}`);
  return { days: new Set(daily.map((e) => e.day)).size, moods: moods.join(', ') };
}

/** The first day of the month or year a look-back entry is about. */
export const periodStart = (
  kind: 'month' | 'year',
  day: LocalDate,
  cal: CalendarKind,
): LocalDate | null =>
  kind === 'month'
    ? (monthDays(monthOf(day, cal))[0] ?? null)
    : (yearRange(yearOf(day, cal), cal)?.from ?? null);

export const periodTitle = (kind: 'month' | 'year', day: LocalDate, cal: CalendarKind): string =>
  kind === 'month' ? monthTitle(monthOf(day, cal)) : String(yearOf(day, cal));

/** Questions to start from; the owner deletes what they don't need. */
export const TEMPLATES: Record<'day' | 'month' | 'year', { name: string; body: string }[]> = {
  day: [
    {
      name: 'Three questions',
      body: '## What went well?\n\n\n## What was hard?\n\n\n## What about tomorrow?\n\n',
    },
    { name: 'Gratitude', body: '## Today I’m grateful for\n\n- \n- \n- \n' },
  ],
  month: [
    {
      name: 'Look back',
      body: '## The best of this month\n\n\n## What I learned\n\n\n## What I want next month\n\n',
    },
  ],
  year: [
    {
      name: 'Look back',
      body: '## The moments that mattered\n\n\n## What changed\n\n\n## What I’m proud of\n\n\n## What I’m leaving behind\n\n\n## Next year\n\n',
    },
  ],
};
export const templatesFor = (kind: JournalKind) => TEMPLATES[kind === 'custom' ? 'day' : kind];
