import { router } from 'expo-router';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormSection } from '@/components/form/fields';
import { LinkRow } from '@/components/link-row';
import { setReceipt } from '@/features/money/data/transactions-repo';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { tryOrTell } from '@/lib/confirm';

import { useDocument } from '../hooks/use-documents';
import { documentHref, newDocumentHref } from '../routes';

/** A transaction's receipt: a document like any other, linked to it. */
export function Receipt({ txId, documentId }: { txId: string; documentId: string | null }) {
  const { data: doc } = useDocument(documentId ?? '');
  const unlink = usePlanWrite((db) => setReceipt(db, txId, null));
  return (
    <FormSection title="Receipt">
      {doc ? (
        <>
          <Card padded={false} className="p-xs">
            <LinkRow
              icon="documents"
              title={doc.name}
              detail={doc.trashed_at ? 'In the trash' : null}
              onPress={() => router.push(documentHref(doc.id))}
            />
          </Card>
          <Button
            title="Unlink the receipt"
            variant="ghost"
            onPress={() => void tryOrTell(() => unlink.mutateAsync(undefined))}
          />
        </>
      ) : (
        <Button
          title="Attach a receipt"
          variant="outline"
          onPress={() => router.push(newDocumentHref({ receiptFor: txId }))}
        />
      )}
    </FormSection>
  );
}
