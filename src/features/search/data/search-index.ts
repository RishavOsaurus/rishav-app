import type { Href } from 'expo-router';

import { listDocuments } from '@/features/documents/data/documents-repo';
import { categoryLabel } from '@/features/documents/domain/types';
import { documentHref } from '@/features/documents/routes';
import { goalHref, habitHref, resolutionHref } from '@/features/growth/routes';
import { listBills } from '@/features/money/data/bills-repo';
import { allCategories } from '@/features/money/data/categories-repo';
import { listDebts } from '@/features/money/data/debts-repo';
import { listSavingsGoals } from '@/features/money/data/savings-repo';
import { listTransactions } from '@/features/money/data/transactions-repo';
import { formatMoney } from '@/features/money/domain/amount';
import { categoriesOf, describe } from '@/features/money/domain/describe';
import {
  accountHref,
  billHref,
  debtHref,
  savingHref,
  transactionHref,
} from '@/features/money/routes';
import { listPeople } from '@/features/people/data/people-repo';
import { personHref } from '@/features/people/routes';
import {
  listBookmarks,
  listJournal,
  listMemories,
  listNotes,
} from '@/features/vault/data/vault-repo';
import { domainOf } from '@/features/vault/domain/schema';
import { moodLabel, noteTitle, periodTitle, preview } from '@/features/vault/domain/text';
import { bookmarkHref, entryHref, memoryHref, noteHref } from '@/features/vault/routes';
import { formatDate } from '@/lib/calendar/format';
import type { CalendarKind } from '@/lib/calendar/preference';
import type { Db } from '@/lib/db/database';
import { matchesWords } from '@/lib/search';
import { readList } from '@/lib/tags';

export const GROUPS = [
  'Tasks',
  'Projects',
  'Goals and resolutions',
  'Habits',
  'People',
  'Transactions',
  'Accounts, bills and debts',
  'Documents',
  'Notes',
  'Journal',
  'Memories',
  'Bookmarks',
] as const;
export type Group = (typeof GROUPS)[number];
export type Entry = {
  id: string;
  group: Group;
  title: string;
  detail: string | null;
  /** What's searched: the title, details, notes and tags. */
  texts: (string | null | undefined)[];
  href: Href;
};
type Simple = { id: string; title: string; description: string | null; done: number };

/** Everything that can be found, in the order it's shown. Built again after every change. */
export async function buildSearchIndex(db: Db, cal: CalendarKind): Promise<Entry[]> {
  const day = (d: string) => formatDate(d, cal, 'dayMonthYear');
  const join = (...parts: (string | null | undefined | false)[]) =>
    parts.filter(Boolean).join(' · ') || null;
  const simple = (sql: string) => db.all<Simple>(sql);
  const out: Entry[] = [];
  const add = (
    group: Group,
    id: string,
    title: string,
    detail: string | null,
    href: Href,
    ...more: (string | null | undefined)[]
  ) => out.push({ id, group, title, detail, href, texts: [title, detail, ...more] });
  const link = (pathname: string, id: string) => ({ pathname, params: { id } }) as unknown as Href;

  const tasks = await db.all<Simple & { due_date: string | null; steps: string | null }>(
    `SELECT t.id, t.title, t.description, t.completed_at IS NOT NULL AS done, t.due_date,
       (SELECT group_concat(s.title, ' ') FROM subtasks s
        WHERE s.task_id = t.id AND s.deleted_at IS NULL) AS steps
     FROM tasks t WHERE t.deleted_at IS NULL
     ORDER BY t.completed_at IS NOT NULL, t.due_date IS NULL, t.due_date, t.created_at DESC`,
  );
  for (const t of tasks) {
    const detail = join(t.done === 1 && 'Done', t.due_date && day(t.due_date));
    add('Tasks', t.id, t.title, detail, link('/task/[id]', t.id), t.description, t.steps);
  }
  for (const p of await simple(
    `SELECT id, name AS title, description, status IN ('done', 'archived') AS done
     FROM projects WHERE deleted_at IS NULL ORDER BY done, name COLLATE NOCASE`,
  )) {
    const detail = p.done === 1 ? 'Finished' : null;
    add('Projects', p.id, p.title, detail, link('/project/[id]', p.id), p.description);
  }
  for (const g of await simple(
    `SELECT id, title, description, status <> 'active' AS done
     FROM goals WHERE deleted_at IS NULL ORDER BY done, created_at DESC`,
  )) {
    const detail = g.done === 1 ? 'Goal, finished' : 'Goal';
    add('Goals and resolutions', g.id, g.title, detail, goalHref(g.id), g.description);
  }
  for (const r of await simple(
    `SELECT id, title, description, year AS done
     FROM resolutions WHERE deleted_at IS NULL ORDER BY year DESC, position`,
  )) {
    const detail = `Resolution, ${r.done}`;
    add('Goals and resolutions', r.id, r.title, detail, resolutionHref(r.id), r.description);
  }
  for (const h of await simple(
    `SELECT id, name AS title, description, archived_at IS NOT NULL AS done
     FROM habits WHERE deleted_at IS NULL ORDER BY done, position`,
  )) {
    const detail = h.done === 1 ? 'Archived' : null;
    add('Habits', h.id, h.title, detail, habitHref(h.id), h.description);
  }
  for (const p of await listPeople(db)) {
    add('People', p.id, p.name, p.relationship, personHref(p.id), p.notes, p.phone, p.email);
  }

  const own = new Map((await allCategories(db)).map((c) => [c.id, c]));
  for (const t of await listTransactions(db)) {
    const d = describe(t, own);
    add(
      'Transactions',
      t.id,
      d.title,
      join(day(t.day), d.detail, formatMoney(t.amount)),
      transactionHref(t.id),
      ...categoriesOf(t, own).flatMap((c) => [c.name, c.rootName]),
      ...readList(t.tags),
      t.notes,
      // "1500" finds NPR 1,500.
      String(t.amount / 100),
    );
  }
  const money = 'Accounts, bills and debts';
  for (const a of await db.all<{ id: string; name: string }>(
    'SELECT id, name FROM accounts WHERE deleted_at IS NULL ORDER BY name COLLATE NOCASE',
  )) {
    add(money, a.id, a.name, 'Account', accountHref(a.id));
  }
  for (const b of await listBills(db)) add(money, b.id, b.name, 'Bill', billHref(b.id), b.notes);
  for (const d of await listDebts(db)) {
    const detail = d.direction === 'owe' ? 'You owe' : 'Owes you';
    add(money, d.id, d.party, detail, debtHref(d.id), d.notes);
  }
  for (const g of await listSavingsGoals(db)) {
    add(money, g.id, g.name, 'Savings goal', savingHref(g.id), g.notes);
  }

  for (const d of await listDocuments(db)) {
    add(
      'Documents',
      d.id,
      d.name,
      join(categoryLabel(d.category), d.folder_name, d.archived_at && 'Archived'),
      documentHref(d.id),
      d.description,
      d.notes,
      d.institution,
      d.qualification,
      d.semester,
      d.examination,
      ...readList(d.tags),
    );
  }
  for (const n of await listNotes(db)) {
    const detail = join(n.collection_name, n.title ? preview(n.body, 80) : null);
    add('Notes', n.id, noteTitle(n), detail, noteHref(n.id), n.body, ...readList(n.tags));
  }
  for (const e of await listJournal(db)) {
    const when =
      e.kind === 'month' || e.kind === 'year' ? periodTitle(e.kind, e.day, e.calendar) : day(e.day);
    const detail = join(e.title ? when : null, moodLabel(e.mood), preview(e.body, 80));
    add('Journal', e.id, e.title ?? when, detail, entryHref(e.id), e.body, ...readList(e.tags));
  }
  for (const m of await listMemories(db)) {
    const detail = join(day(m.day), m.location);
    add('Memories', m.id, m.title, detail, memoryHref(m.id), m.description, ...readList(m.tags));
  }
  for (const b of await listBookmarks(db)) {
    const title = b.title ?? domainOf(b.url);
    const detail = join(b.title && domainOf(b.url), b.collection_name);
    add(
      'Bookmarks',
      b.id,
      title,
      detail,
      bookmarkHref(b.id),
      b.url,
      b.description,
      b.notes,
      ...readList(b.tags),
    );
  }
  return out;
}

/** What matches, by kind, in the order of `GROUPS`; kinds with nothing are left out. */
export function searchIndex(index: readonly Entry[], typed: string) {
  if (typed.trim() === '') return [];
  const found = index.filter((e) => matchesWords(e.texts, typed));
  return GROUPS.map((group) => ({ group, items: found.filter((e) => e.group === group) })).filter(
    (g) => g.items.length > 0,
  );
}
