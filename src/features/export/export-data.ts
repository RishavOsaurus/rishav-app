import type { Db, SqlValue } from '@/lib/db/database';
import { SYNCED_TABLES } from '@/lib/sync/outbox';
import { readList } from '@/lib/tags';

import { partsOf, listTransactions } from '@/features/money/data/transactions-repo';
import { allCategories } from '@/features/money/data/categories-repo';
import { categoryInfo } from '@/features/money/domain/categories';
import { TYPE_LABELS } from '@/features/money/domain/types';

/**
 * Everything the app holds, table by table, as readable text. Deleted things
 * aren't in it. Document files aren't either: only their details are.
 */
export async function exportEverything(db: Db, now = new Date()): Promise<string> {
  const tables: Record<string, Record<string, SqlValue>[]> = {};
  for (const table of SYNCED_TABLES) {
    tables[table] = await db.all(
      `SELECT * FROM ${table} WHERE deleted_at IS NULL ORDER BY created_at, id`,
    );
  }
  const about = {
    app: 'The Rishav App',
    exported_at: now.toISOString(),
    notes: [
      'Amounts are whole paisa: 12345 means NPR 123.45.',
      'Days are YYYY-MM-DD in the English calendar. Times ending in Z are UTC.',
      'Document files are not included, only their details.',
    ],
  };
  return JSON.stringify({ ...about, tables }, null, 2);
}

/** One CSV cell. A leading =, +, - or @ in text would run as a formula in Excel, so it's quoted. */
export function cell(value: string | number | null): string {
  if (typeof value === 'number') return String(value);
  const text = value ?? '';
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** "-1234.50" from paisa, without going through a decimal number. */
export function decimal(paisa: number): string {
  const digits = String(Math.abs(paisa)).padStart(3, '0');
  return `${paisa < 0 ? '-' : ''}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

/** Every transaction for a spreadsheet; a split one has a row for each part. */
export async function exportTransactions(db: Db): Promise<string> {
  const own = new Map((await allCategories(db)).map((c) => [c.id, c]));
  const head = 'Day,Type,Amount (NPR),Category,Account,To account,Who,Notes,Tags';
  const rows = (await listTransactions(db)).flatMap((t) => {
    const parts = partsOf(t);
    return (parts.length > 0 ? parts : [t]).map((p) =>
      [
        cell(t.day),
        cell(TYPE_LABELS[t.type]),
        decimal(t.type === 'expense' ? -p.amount : p.amount),
        cell(categoryInfo(p, own)?.name ?? null),
        cell(t.account_name),
        cell(t.to_account_name),
        cell(t.party),
        cell(t.notes),
        cell(readList(t.tags).join(', ')),
      ].join(','),
    );
  });
  // The mark at the start tells Excel this is UTF-8, so Nepali text survives.
  return `\uFEFF${[head, ...rows].join('\r\n')}\r\n`;
}
