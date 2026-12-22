/** How long the app may sit in the background before it locks again. */
export const LOCK_AFTER_MS = 60_000;

/**
 * Should the app lock on returning to the foreground? Yes after more than a
 * minute away. If the clock went backwards (the time was changed), lock to be
 * safe. `backgroundedAt` is null when the app never left the foreground.
 */
export function shouldLock(
  now: number,
  backgroundedAt: number | null,
  lockAfterMs: number = LOCK_AFTER_MS,
): boolean {
  if (backgroundedAt === null) return false;
  const away = now - backgroundedAt;
  return away < 0 || away > lockAfterMs;
}
