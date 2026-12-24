import type { AccountItem } from '../data/accounts-repo';

/** Accounts to choose from: the active ones, and any already chosen even if archived since. */
export const accountChoices = (
  accounts: readonly AccountItem[],
  chosen: readonly (string | null | undefined)[] = [],
) =>
  accounts
    .filter((a) => a.archived_at === null || chosen.includes(a.id))
    .map((a) => ({ value: a.id, label: a.name }));
