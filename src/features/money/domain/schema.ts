import { z } from 'zod';

import { tagsField } from '@/lib/tags';
import { isLocalDate, parts, type LocalDate } from '@/lib/time';

import { parseAmount } from './amount';
import { isBuiltIn } from './categories';
import { ACCOUNT_TYPES, ENTRY_TYPES, type Direction, type EntryType } from './types';

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Keep this under ${max} characters.` })
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .default(null);

/** Check even when another field is wrong, so every problem shows at once. */
export const ALWAYS = () => true;

/** A typed amount, turned into whole paisa. */
export const amountField = (options: { zero: boolean }) =>
  z.string().transform((typed, ctx) => {
    const parsed = parseAmount(options.zero && typed.trim() === '' ? '0' : typed);
    if (!parsed.ok) {
      ctx.addIssue({ code: 'custom', message: parsed.error });
      return z.NEVER;
    }
    if (parsed.paisa === 0 && !options.zero) {
      ctx.addIssue({ code: 'custom', message: 'Enter an amount above zero.' });
      return z.NEVER;
    }
    return parsed.paisa;
  });

/** A credit card's balance is what's owed, so it's stored below zero. */
export const signedBalance = (type: string, paisa: number) =>
  type === 'credit_card' && paisa !== 0 ? -paisa : paisa;

export const accountInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, { error: 'Give the account a name.' })
      .max(60, { error: 'Keep the name under 60 characters.' }),
    type: z.enum(ACCOUNT_TYPES).default('bank'),
    institution: optionalText(100),
    /** As typed: what's in it now, or what's owed on a credit card. */
    opening: amountField({ zero: true }).default(0),
    notes: optionalText(5000),
  })
  .transform(({ opening, ...rest }) => ({
    ...rest,
    opening_balance: signedBalance(rest.type, opening),
  }));
export type AccountInput = z.input<typeof accountInputSchema>;
export type AccountData = z.output<typeof accountInputSchema>;

/** The real balance, typed when the app's figure is off. */
export const correctionSchema = z.object({ actual: amountField({ zero: true }) });

export const directionOf = (type: EntryType): Direction | null =>
  type === 'transfer' ? null : type === 'income' ? 'income' : 'expense';

/** A picked category as the two columns it's stored in. */
export const columnsFor = (direction: Direction | null, picked: string | null) =>
  direction !== null && picked !== null && isBuiltIn(direction, picked)
    ? { category: picked, category_id: null }
    : { category: null, category_id: picked };

/** Only an expense can be split. */
const isSplit = (v: { type: EntryType; splits?: readonly unknown[] }) =>
  v.type === 'expense' && (v.splits?.length ?? 0) > 0;

/**
 * An expense, income, transfer or refund. `category` is a built-in key or the
 * id of one of the owner's own. `today` keeps out days that haven't happened,
 * which would change today's balance.
 */
export const transactionInputSchema = (today: LocalDate) =>
  z
    .object({
      type: z.enum(ENTRY_TYPES),
      amount: amountField({ zero: false }),
      account_id: z.string().min(1, { error: 'Choose an account.' }),
      to_account_id: z.string().nullable().default(null),
      day: z
        .string()
        .refine(isLocalDate, { error: 'Pick a valid day.' })
        .refine((d) => d <= today, { error: 'That day hasn’t happened yet.' })
        .refine((d) => parts(d)[0] >= 1970, { error: 'Pick a later day.' }),
      category: z.string().nullable().default(null),
      party: optionalText(100),
      notes: optionalText(5000),
      tags: tagsField,
      /** One purchase over several categories; empty when it isn't split. */
      splits: z
        .array(
          z.object({
            category: z.string().nullable(),
            amount: amountField({ zero: false }),
          }),
        )
        .default([]),
    })
    .refine((v) => v.type !== 'expense' || (v.splits ?? []).every((s) => !!s.category), {
      error: 'Choose a category for each part.',
      path: ['splits'],
      when: ALWAYS,
    })
    .refine(
      (v) =>
        v.type !== 'expense' ||
        v.splits.length === 0 ||
        v.splits.reduce((sum, s) => sum + s.amount, 0) === v.amount,
      { error: 'The parts don’t add up to the amount.', path: ['splits'] },
    )
    .refine((v) => v.type === 'transfer' || isSplit(v) || !!v.category, {
      error: 'Choose a category.',
      path: ['category'],
      when: ALWAYS,
    })
    .refine((v) => v.type !== 'transfer' || !!v.to_account_id, {
      error: 'Choose where the money goes.',
      path: ['to_account_id'],
      when: ALWAYS,
    })
    .refine((v) => v.type !== 'transfer' || v.to_account_id !== v.account_id, {
      error: 'Choose a different account.',
      path: ['to_account_id'],
      when: ALWAYS,
    })
    .transform((v) => {
      const direction = directionOf(v.type);
      const splits = isSplit(v)
        ? v.splits.map((s) => ({ ...columnsFor('expense', s.category), amount: s.amount }))
        : [];
      return {
        ...v,
        to_account_id: v.type === 'transfer' ? v.to_account_id : null,
        // The field is hidden on a transfer, so a name typed earlier mustn't be kept.
        party: v.type === 'transfer' ? null : v.party,
        // A split one still needs a category of its own: its first part's.
        ...(splits.length > 0
          ? { category: splits[0].category, category_id: splits[0].category_id }
          : columnsFor(direction, direction === null ? null : v.category)),
        splits,
      };
    });
export type TransactionInput = z.input<ReturnType<typeof transactionInputSchema>>;
export type TransactionData = z.output<ReturnType<typeof transactionInputSchema>>;

export const categoryInputSchema = z
  .object({
    direction: z.enum(['income', 'expense']),
    name: z
      .string()
      .trim()
      .min(1, { error: 'Give the category a name.' })
      .max(40, { error: 'Keep the name under 40 characters.' }),
    parent: z.string().nullable().default(null),
  })
  .refine((c) => c.parent === null || isBuiltIn(c.direction, c.parent), {
    error: 'Choose a category from the list.',
    path: ['parent'],
  });
export type CategoryInput = z.input<typeof categoryInputSchema>;
export type CategoryData = z.output<typeof categoryInputSchema>;
