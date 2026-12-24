/**
 * Whether every typed word is somewhere in the texts, in any order and
 * whatever the capitals. A "#" before a word is ignored, so tags can be typed
 * the way they're shown.
 */
export function matchesWords(texts: readonly (string | null | undefined)[], typed: string) {
  const all = texts.filter(Boolean).join(' ').toLocaleLowerCase();
  return typed
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .every((word) => all.includes(word.replace(/^#/, '')));
}
