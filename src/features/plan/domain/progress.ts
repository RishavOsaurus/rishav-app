/** A project's progress: done / total of its (non-deleted) tasks. */
export function progress(
  done: number,
  total: number,
): { done: number; total: number; ratio: number; label: string } {
  const safeTotal = Math.max(0, total);
  const safeDone = Math.min(Math.max(0, done), safeTotal);
  const ratio = safeTotal === 0 ? 0 : safeDone / safeTotal;
  const label = safeTotal === 0 ? 'No tasks yet' : `${safeDone} of ${safeTotal} done`;
  return { done: safeDone, total: safeTotal, ratio, label };
}
