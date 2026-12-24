import { z } from 'zod';

import { parseRecurrence } from '@/features/plan/domain/recurrence';
import { recurrenceSchema } from '@/features/plan/domain/schema';
import { alertStyleSchema } from '@/lib/notifications/alert-style';
import { isLocalDate, isLocalTime, type LocalDate } from '@/lib/time';

import { ALWAYS, amountField, columnsFor, optionalText } from './schema';

const localDay = z.string().refine(isLocalDate, { error: 'Pick a valid day.' });
const past = (today: LocalDate) =>
  localDay.refine((d) => d <= today, { error: 'That day hasn’t happened yet.' });
const name = (what: string) =>
  z
    .string()
    .trim()
    .min(1, { error: `Give ${what} a name.` })
    .max(100, { error: 'Keep the name under 100 characters.' });
const flag = z.boolean().transform((on): 0 | 1 => (on ? 1 : 0));

/** How something due reminds; shared by bills, debts and documents. */
export const remindFields = (before: number) => ({
  remind: flag.default(1),
  remind_before: z.number().int().min(0).max(365).default(before),
  alert_style: alertStyleSchema.default('notification'),
  remind_time: z.string().refine(isLocalTime, { error: 'Pick a valid time.' }).default('09:00'),
});

export const billInputSchema = z
  .object({
    name: name('it'),
    type: z.enum(['expense', 'income', 'transfer']),
    amount: amountField({ zero: false }),
    account_id: z.string().min(1, { error: 'Choose an account.' }),
    to_account_id: z.string().nullable().default(null),
    category: z.string().nullable().default(null),
    recurrence: recurrenceSchema,
    next_due: localDay,
    end_day: localDay.nullable().default(null),
    notes: optionalText(5000),
    ...remindFields(1),
  })
  .refine((v) => v.type === 'transfer' || !!v.category, {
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
  .refine((v) => !v.end_day || v.end_day >= v.next_due, {
    error: 'The last day is before the next one.',
    path: ['end_day'],
  })
  .transform(({ category, recurrence, ...v }) => ({
    ...v,
    to_account_id: v.type === 'transfer' ? v.to_account_id : null,
    ...(v.type === 'transfer'
      ? { category: null, category_id: null }
      : columnsFor(v.type, category)),
    recurrence: JSON.stringify(recurrence),
  }));
export type BillInput = z.input<typeof billInputSchema>;
export type BillData = z.output<typeof billInputSchema>;
export const ruleOf = (json: string) =>
  parseRecurrence(json) ?? ({ kind: 'monthly', interval: 1 } as const);

/** "12" or "12.5" percent a year, stored as hundredths of a percent. */
const percent = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\d{1,4}(\.\d{1,2})?$/.test(v), {
    error: 'Use a number like 12 or 12.5.',
  })
  .transform((v) => {
    if (v === '') return null;
    const [whole, rest = ''] = v.split('.');
    return Number(whole) * 100 + Number(rest.padEnd(2, '0'));
  })
  .default(null);
export const percentText = (bp: number | null) => (bp === null ? '' : String(bp / 100));

export const debtInputSchema = (today: LocalDate) =>
  z
    .object({
      direction: z.enum(['owe', 'lent']),
      person_id: z.string().nullable().default(null),
      party: name('the person or place'),
      amount: amountField({ zero: false }),
      day: past(today),
      due_day: localDay.nullable().default(null),
      interest: percent,
      account_id: z.string().nullable().default(null),
      notes: optionalText(5000),
      ...remindFields(1),
    })
    .refine((v) => !v.due_day || v.due_day >= v.day, {
      error: 'That’s before the day it started.',
      path: ['due_day'],
    })
    .transform(({ interest, ...v }) => ({ ...v, interest_bp: interest }));
export type DebtInput = z.input<ReturnType<typeof debtInputSchema>>;
export type DebtData = z.output<ReturnType<typeof debtInputSchema>>;

export const repaymentInputSchema = (today: LocalDate) =>
  z
    .object({
      amount: amountField({ zero: true }),
      interest: amountField({ zero: true }).default(0),
      day: past(today),
      account_id: z.string().nullable().default(null),
      notes: optionalText(500),
    })
    .refine((v) => v.amount + v.interest > 0, {
      error: 'Enter an amount above zero.',
      path: ['amount'],
    });
export type RepaymentInput = z.input<ReturnType<typeof repaymentInputSchema>>;
export type RepaymentData = z.output<ReturnType<typeof repaymentInputSchema>>;

export const savingsGoalInputSchema = z.object({
  name: name('it'),
  target_amount: amountField({ zero: false }),
  target_day: localDay.nullable().default(null),
  account_id: z.string().nullable().default(null),
  notes: optionalText(5000),
});
export type SavingsGoalInput = z.input<typeof savingsGoalInputSchema>;
export type SavingsGoalData = z.output<typeof savingsGoalInputSchema>;

/** Adding to a goal, or taking back out of it. */
export const contributionInputSchema = (today: LocalDate, saved: number) =>
  z
    .object({
      out: z.boolean().default(false),
      amount: amountField({ zero: false }),
      day: past(today),
      notes: optionalText(500),
    })
    .refine((v) => !v.out || v.amount <= saved, {
      error: 'There isn’t that much in it.',
      path: ['amount'],
    })
    .transform(({ out, amount, ...v }) => ({ ...v, amount: out ? -amount : amount }));
export type ContributionInput = z.input<ReturnType<typeof contributionInputSchema>>;
export type ContributionData = z.output<ReturnType<typeof contributionInputSchema>>;

export const budgetInputSchema = z
  .object({
    /** Null: all spending. */
    category: z.string().nullable().default(null),
    amount: amountField({ zero: false }),
    period: z.enum(['month', 'custom']).default('month'),
    calendar: z.enum(['ad', 'bs']).default('ad'),
    start_day: localDay,
    end_day: localDay.nullable().default(null),
    rollover: flag.default(0),
    alert_percent: z.number().int().min(1).max(100).nullable().default(80),
  })
  .refine((v) => v.period !== 'custom' || (v.end_day !== null && v.end_day >= v.start_day), {
    error: 'Pick a last day on or after the first.',
    path: ['end_day'],
    when: ALWAYS,
  })
  .transform(({ category, ...v }) => ({
    ...v,
    name: null,
    ...columnsFor('expense', category),
    end_day: v.period === 'custom' ? v.end_day : null,
    rollover: v.period === 'custom' ? (0 as const) : v.rollover,
  }));
export type BudgetInput = z.input<typeof budgetInputSchema>;
export type BudgetData = z.output<typeof budgetInputSchema>;
