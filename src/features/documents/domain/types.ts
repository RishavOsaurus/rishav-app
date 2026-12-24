import type { AlertStyle } from '@/lib/notifications/alert-style';

type Row = { id: string; created_at: string; updated_at: string; deleted_at: string | null };

export const DOCUMENT_CATEGORIES = [
  { value: 'identity', label: 'Identity' },
  { value: 'academic', label: 'Academic' },
  { value: 'employment', label: 'Employment' },
  { value: 'financial', label: 'Financial' },
  { value: 'legal', label: 'Legal' },
  { value: 'medical', label: 'Medical' },
  { value: 'projects', label: 'Projects' },
  { value: 'misc', label: 'Other' },
] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number]['value'];
export const categoryLabel = (value: DocumentCategory): string =>
  DOCUMENT_CATEGORIES.find((c) => c.value === value)?.label ?? 'Other';

export type FolderRow = Row & { name: string; parent_id: string | null };

export type DocumentRow = Row & {
  name: string;
  description: string | null;
  category: DocumentCategory;
  folder_id: string | null;
  issue_day: string | null;
  expiry_day: string | null;
  institution: string | null;
  qualification: string | null;
  semester: string | null;
  examination: string | null;
  result_day: string | null;
  /** JSON list of words. */
  tags: string | null;
  notes: string | null;
  favourite: 0 | 1;
  remind: 0 | 1;
  remind_before: number;
  alert_style: AlertStyle;
  remind_time: string;
  archived_at: string | null;
  trashed_at: string | null;
};

export type VersionRow = Row & {
  document_id: string;
  version: number;
  /** Where the file is in the private bucket: "<user id>/<document id>/<version id>". */
  storage_path: string;
  file_name: string;
  file_type: string;
  file_size: number;
};
