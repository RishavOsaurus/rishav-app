import { File } from 'expo-file-system';
import * as WebBrowser from 'expo-web-browser';
import { AppState } from 'react-native';

import { OwnerError } from '@/lib/confirm';
import { shareTemporary } from '@/lib/share-file';

import { downloadName } from '../domain/files';
import type { VersionRow } from '../domain/types';
import { bucket } from './bucket';

type Stored = Pick<VersionRow, 'storage_path' | 'file_name' | 'file_type'>;
const OFFLINE = 'Files are kept online. Check your connection and try again.';

const linkTo = (file: Stored, saveAs?: string) =>
  bucket.link(file.storage_path, saveAs).catch(() => {
    throw new OwnerError(OFFLINE);
  });

/**
 * Shows a file in the phone's own viewer, through a link that works for a
 * minute. The viewer sits above the app lock, so it closes when the app goes
 * to the background.
 */
export async function viewFile(file: Stored): Promise<void> {
  const url = await linkTo(file);
  const leaving = AppState.addEventListener('change', (state) => {
    if (state === 'background') void WebBrowser.dismissBrowser().catch(() => {});
  });
  try {
    await WebBrowser.openBrowserAsync(url);
  } finally {
    leaving.remove();
  }
}

/** Downloads a copy and hands it to the share sheet (Files, Mail, WhatsApp…), then deletes it. */
export async function shareFile(name: string, file: Stored): Promise<void> {
  const url = await linkTo(file);
  await shareTemporary(downloadName(name, file.file_name), file.file_type, (copy) =>
    File.downloadFileAsync(url, copy, { idempotent: true }).catch(() => {
      throw new OwnerError(OFFLINE);
    }),
  );
}
