import Storage from 'expo-sqlite/kv-store';
import { z } from 'zod';
import { create } from 'zustand';

/** Home's blocks, in the order a new phone shows them. */
export const BLOCKS = [
  { id: 'quick', label: 'Quick add' },
  { id: 'today', label: 'Today’s tasks' },
  { id: 'habits', label: 'Habits' },
  { id: 'upcoming', label: 'Next 7 days' },
  { id: 'reminders', label: 'Next reminders' },
  { id: 'goals', label: 'This month’s goals' },
  { id: 'money', label: 'Money this month' },
  { id: 'budgets', label: 'Budgets' },
  { id: 'birthdays', label: 'Upcoming birthdays' },
  { id: 'documents', label: 'Recent documents' },
  { id: 'notes', label: 'Recent notes' },
  { id: 'journal', label: 'Recent journal entries' },
] as const;
export type BlockId = (typeof BLOCKS)[number]['id'];
export type Layout = { order: BlockId[]; hidden: BlockId[] };

const KEY = 'home-blocks';
const ALL = BLOCKS.map((b) => b.id);
const saved = z.object({ order: z.array(z.string()), hidden: z.array(z.string()) });

/** Reads a saved layout. Blocks it doesn't know (added since) go at the end, shown. */
export function parseLayout(text: string | null): Layout {
  let raw: z.infer<typeof saved> = { order: [], hidden: [] };
  try {
    raw = saved.parse(JSON.parse(text ?? ''));
  } catch {
    // Nothing saved, or not readable: the usual order.
  }
  const known = [...new Set(raw.order)].filter((id): id is BlockId =>
    (ALL as string[]).includes(id),
  );
  return {
    order: [...known, ...ALL.filter((id) => !known.includes(id))],
    hidden: ALL.filter((id) => raw.hidden.includes(id)),
  };
}

export function moveBlock(layout: Layout, id: BlockId, by: 1 | -1): Layout {
  const from = layout.order.indexOf(id);
  const to = from + by;
  if (to < 0 || to >= layout.order.length) return layout;
  const order = [...layout.order];
  [order[from], order[to]] = [order[to], order[from]];
  return { ...layout, order };
}

export const showBlock = (layout: Layout, id: BlockId, shown: boolean): Layout => ({
  ...layout,
  hidden: shown ? layout.hidden.filter((h) => h !== id) : [...new Set([...layout.hidden, id])],
});

function load(): Layout {
  try {
    return parseLayout(Storage.getItemSync(KEY));
  } catch {
    return parseLayout(null);
  }
}

/** Kept on this phone only, like the theme. */
export const useHomeLayout = create<Layout>(load);

export function changeLayout(change: (layout: Layout) => Layout): void {
  const { order, hidden } = change(useHomeLayout.getState());
  useHomeLayout.setState({ order, hidden });
  Storage.setItemAsync(KEY, JSON.stringify({ order, hidden })).catch((error) => {
    if (__DEV__) console.warn('[home]', error);
  });
}
