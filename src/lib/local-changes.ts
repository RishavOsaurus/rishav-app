/**
 * A tiny signal raised after every local write, so background work (backup,
 * reminder scheduling) can react without the screens knowing about it.
 */
type Listener = () => void;
const listeners = new Set<Listener>();

export function onLocalChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifyLocalChange(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch (error) {
      if (__DEV__) console.warn('[changes] listener failed', error);
    }
  });
}
