import { getSupabase } from '@/lib/supabase';

/** The private place for files. Behind an interface so uploads can be tested without a network. */
export type Bucket = {
  upload(path: string, bytes: ArrayBuffer, type: string): Promise<void>;
  /** Removing a file that isn't there is fine. */
  remove(paths: readonly string[]): Promise<void>;
  /** A link that works for a minute; with `saveAs`, it downloads under that name. */
  link(path: string, saveAs?: string): Promise<string>;
};

const LINK_SECONDS = 60;
const files = () => getSupabase().storage.from('documents');

export const bucket: Bucket = {
  async upload(path, bytes, type) {
    // No upsert: a path is used once, so a file can never be overwritten.
    const { error } = await files().upload(path, bytes, { contentType: type, upsert: false });
    if (error) throw new Error(error.message);
  },
  async remove(paths) {
    if (paths.length === 0) return;
    const { error } = await files().remove([...paths]);
    if (error) throw new Error(error.message);
  },
  async link(path, saveAs) {
    const { data, error } = await files().createSignedUrl(
      path,
      LINK_SECONDS,
      saveAs ? { download: saveAs } : undefined,
    );
    if (error || !data) throw new Error(error?.message ?? 'No link.');
    return data.signedUrl;
  },
};
