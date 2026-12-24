import { matchesWords } from '@/lib/search';
import { readList } from '@/lib/tags';

import type { DocumentItem } from '../data/documents-repo';
import { categoryLabel, type FolderRow } from './types';

/** Whether every typed word is somewhere in the document's details. */
export const matchesDocument = (d: DocumentItem, typed: string): boolean =>
  matchesWords(
    [
      d.name,
      d.description,
      d.notes,
      d.file_name,
      d.folder_name,
      d.institution,
      d.qualification,
      d.semester,
      d.examination,
      categoryLabel(d.category),
      ...readList(d.tags),
    ],
    typed,
  );

/** "School / +2 / Marks". Stops at a missing folder or a loop. */
export function folderPath(id: string | null, folders: readonly FolderRow[]): string {
  const names: string[] = [];
  const seen = new Set<string>();
  for (let at = id; at !== null && !seen.has(at);) {
    seen.add(at);
    const folder = folders.find((f) => f.id === at);
    if (!folder) break;
    names.unshift(folder.name);
    at = folder.parent_id;
  }
  return names.join(' / ');
}

/** Academic documents under their institution, the ones without one last. */
export function byInstitution(documents: readonly DocumentItem[]) {
  const groups = new Map<string, DocumentItem[]>();
  for (const d of documents) {
    const key = d.institution ?? '';
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  return [...groups]
    .sort(([a], [b]) => Number(a === '') - Number(b === '') || a.localeCompare(b))
    .map(([institution, items]) => ({ title: institution || 'No institution', items }));
}
