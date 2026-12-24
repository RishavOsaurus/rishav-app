import type { Href } from 'expo-router';

// Typed routes don't list folder routes; the screen tests prove these links work.
const href = (pathname: string, params?: Record<string, string | undefined>) =>
  ({ pathname, params }) as unknown as Href;

export const documentHref = (id: string) => href('/document/[id]', { id });
export const documentEditHref = (id: string) => href('/document/[id]/edit', { id });
/** Add a document, into a folder or as a transaction's receipt. */
export const newDocumentHref = (to: { folderId?: string; receiptFor?: string } = {}) =>
  href('/document/new', to);
export const folderHref = (id: string) => href('/folder/[id]', { id });
/** Name a new folder (inside `parentId`), or rename one when `id` is given. */
export const folderFormHref = (to: { id?: string; parentId?: string } = {}) =>
  href('/folder/form', to);
export const trashHref = href('/document/trash');
