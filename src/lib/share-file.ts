import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { OwnerError } from './confirm';

/** Makes a temporary file with `fill`, shares it, and deletes it whatever happens. */
export async function shareTemporary(
  name: string,
  type: string,
  fill: (file: File) => Promise<unknown> | void,
): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new OwnerError('Sharing isn’t available on this phone.');
  }
  const folder = new Directory(Paths.cache, 'to-share');
  if (folder.exists) folder.delete(); // Anything a crash left behind.
  folder.create({ intermediates: true });
  try {
    const file = new File(folder, name);
    await fill(file);
    await Sharing.shareAsync(file.uri, { mimeType: type });
  } finally {
    if (folder.exists) folder.delete();
  }
}
