import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { OwnerError } from '@/lib/confirm';

import { ALLOWED_TYPES, fileType, whyNot } from '../domain/files';
import type { PickedFile } from './upload';

type Source = 'file' | 'photo' | 'camera';

/** A chosen file, checked. `drop` deletes the phone's temporary copy. */
export type Picked = PickedFile & { drop: () => void };

/** Lets the owner choose a file or a photo, or take one. Null if they changed their mind. */
export async function pick(source: Source): Promise<Picked | null> {
  const chosen = source === 'file' ? await fromFiles() : await fromPhotos(source);
  if (!chosen) return null;
  const file = new File(chosen.uri);
  const type = fileType(chosen.name, chosen.type);
  const size = file.size ?? 0;
  const drop = () => {
    try {
      if (file.exists) file.delete();
    } catch {
      // The phone clears temporary files by itself in the end.
    }
  };
  const problem = whyNot({ type, size });
  if (problem || !type) {
    drop();
    throw new OwnerError(problem ?? 'This file can’t be used.');
  }
  return { name: chosen.name, type, size, read: () => file.arrayBuffer(), drop };
}

type Chosen = { uri: string; name: string; type?: string | null };

async function fromFiles(): Promise<Chosen | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [...ALLOWED_TYPES],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const [{ uri, name, mimeType }] = result.assets;
  return { uri, name, type: mimeType };
}

async function fromPhotos(source: 'photo' | 'camera'): Promise<Chosen | null> {
  if (source === 'camera') {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) {
      throw new OwnerError('Allow the camera for this app in your phone’s Settings first.');
    }
  }
  const open =
    source === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const result = await open({ mediaTypes: ['images'], quality: 0.9 });
  if (result.canceled) return null;
  const [{ uri, fileName, mimeType }] = result.assets;
  // The temporary copy's own extension says what it really is now.
  const ext = /\.[a-z0-9]{1,5}$/i.exec(uri)?.[0] ?? '';
  const name = (fileName ?? 'Photo').replace(/\.[a-z0-9]{1,5}$/i, '') + ext;
  return { uri, name, type: mimeType };
}
