import type { Href } from 'expo-router';

import { getDocument, listDocumentReminders } from '@/features/documents/data/documents-repo';
import { getBill, listBillReminders } from '@/features/money/data/bills-repo';
import { getDebt, listDebtReminders } from '@/features/money/data/debts-repo';
import { isActive } from '@/features/money/domain/bills';
import type { Db } from '@/lib/db/database';
import { readLinkPage, type LinkPage } from '@/lib/notifications/actions';
import type { DesiredReminder } from '@/lib/notifications/reconcile';

/** Reminders that open a page: bills, debts and documents. */
export async function listLinkReminders(db: Db, now: Date): Promise<DesiredReminder[]> {
  return [
    ...(await listBillReminders(db, now)),
    ...(await listDebtReminders(db, now)),
    ...(await listDocumentReminders(db, now)),
  ];
}

export const linkHref = ({ on, id }: LinkPage) =>
  ({ pathname: `/${on}/[id]`, params: { id } }) as unknown as Href;

type Due = { remind: number; alert_style: string };
const rings = (due: Due | null) => due?.remind === 1 && due.alert_style === 'alarm';

/** Whether an alarm that went off is still wanted: a paid bill or closed debt stops ringing. */
export async function isLinkAlarmLive(db: Db, page: string, reminderId: string): Promise<boolean> {
  const link = readLinkPage(page);
  if (link?.on === 'bill') {
    const bill = await getBill(db, link.id);
    // The day is part of the id, so a bill that moved on no longer matches.
    return !!bill && isActive(bill) && rings(bill) && reminderId.includes(bill.next_due);
  }
  if (link?.on === 'debt') {
    const debt = await getDebt(db, link.id);
    return (
      !!debt?.due_day && debt.closed_at === null && rings(debt) && reminderId.includes(debt.due_day)
    );
  }
  if (link?.on === 'document') {
    const doc = await getDocument(db, link.id);
    return (
      !!doc?.expiry_day &&
      doc.trashed_at === null &&
      doc.archived_at === null &&
      rings(doc) &&
      reminderId.includes(doc.expiry_day)
    );
  }
  return false;
}
