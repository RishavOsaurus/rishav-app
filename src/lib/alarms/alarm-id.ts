/** FNV-1a, 32 bits, started from a different seed for each part of the id. */
function hash(text: string, seed: number): string {
  let h = (0x811c9dc5 ^ seed) >>> 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  // Final mixing, so similar texts don't give similar ids.
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0).toString(16).padStart(8, '0');
}

/**
 * The alarm id for a reminder: always the same UUID for the same reminder.
 * The iPhone accepts nothing but UUIDs, and reports them in capitals.
 */
export function alarmIdFor(reminderId: string): string {
  const h = [1, 2, 3, 4].map((seed) => hash(reminderId, seed * 0x9e3779b1)).join('');
  // Marked as version 8 ("custom") and the standard variant, as a UUID should be.
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20)}`.toUpperCase();
}
