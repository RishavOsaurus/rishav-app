import { useQuery } from '@tanstack/react-query';

import { useSessionStore } from '@/features/auth/session-store';
import { usePlanQuery } from '@/features/plan/hooks/use-plan';
import type { Db } from '@/lib/db/database';

import { bucket } from '../data/bucket';
import {
  getDocument,
  listDocuments,
  listFolders,
  listTrash,
  listVersions,
} from '../data/documents-repo';

// Under ['plan', …] like everything else, so every write refreshes them.
export const useDocuments = () => usePlanQuery(['documents'], listDocuments);
export const useTrash = () => usePlanQuery(['documents', 'trash'], listTrash);
export const useDocument = (id: string) =>
  usePlanQuery(['documents', 'one', id], (db) => getDocument(db, id));
export const useVersions = (id: string) =>
  usePlanQuery(['documents', 'versions', id], (db) => listVersions(db, id));
export const useFolders = () => usePlanQuery(['documents', 'folders'], listFolders);

/** A photo's one-minute link. Never kept: each visit asks for a new one. */
export const usePhotoLink = (path: string | null) =>
  useQuery({
    queryKey: ['document-link', path],
    queryFn: () => bucket.link(path as string),
    enabled: path !== null,
    gcTime: 0,
    staleTime: 50_000,
  });

/** Where uploads go: this owner's folder in the bucket. */
export function uploadTo(db: Db) {
  const userId = useSessionStore.getState().session?.user.id;
  if (!userId) throw new Error('Not signed in.');
  return { db, bucket, userId };
}
