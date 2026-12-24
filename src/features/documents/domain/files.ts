/** What the bucket takes: the same list as in the Supabase migration. */
const TYPES = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  heif: 'image/heif',
  webp: 'image/webp',
  txt: 'text/plain',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
} as const;
export const ALLOWED_TYPES: readonly string[] = [...new Set(Object.values(TYPES))];
export const MAX_BYTES = 50 * 1024 * 1024;

const extensionOf = (name: string) => /\.([a-z0-9]{1,5})$/i.exec(name)?.[1].toLowerCase() ?? '';

/** The file's type by its extension, or by what the phone said when the name has none we know. */
export function fileType(name: string, said?: string | null): string | null {
  const byName = TYPES[extensionOf(name) as keyof typeof TYPES];
  if (byName) return byName;
  return said && ALLOWED_TYPES.includes(said) ? said : null;
}

/** Why a file can't be added, in the owner's words; null when it can. */
export function whyNot(file: { type: string | null; size: number }): string | null {
  if (!file.type) return 'Use a PDF, a photo, a text file, or a Word, Excel or PowerPoint file.';
  if (file.size <= 0) return 'This file is empty.';
  if (file.size > MAX_BYTES) return 'This file is over 50 MB. Choose a smaller one.';
  return null;
}

/** "2.4 MB" */
export function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

const KINDS: Record<string, string> = { pdf: 'PDF', image: 'Photo', text: 'Text' };
export const kindText = (type: string): string =>
  KINDS[type.split('/')[1]] ??
  KINDS[type.split('/')[0]] ??
  (/sheet|excel/.test(type)
    ? 'Excel'
    : /presentation|powerpoint/.test(type)
      ? 'PowerPoint'
      : 'Word');

export const isImage = (type: string) => type.startsWith('image/');

/** "Citizenship front.jpg" → "Citizenship front", to start the name with. */
export const nameFromFile = (file: string): string =>
  file
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/_+/g, ' ')
    .trim()
    .slice(0, 120);

/** A name that's safe as a file on any phone or computer, with the file's own extension. */
export function downloadName(name: string, original: string): string {
  const ext = extensionOf(original);
  const safe = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${(safe || 'Document').slice(0, 100)}${ext ? `.${ext}` : ''}`;
}
