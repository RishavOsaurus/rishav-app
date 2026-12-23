import { z } from 'zod';

import { BS_FIRST_YEAR, BS_LAST_YEAR, bsToAd } from '@/lib/calendar/bs';
import type { CalendarKind } from '@/lib/calendar/preference';
import { alertStyleSchema } from '@/lib/notifications/alert-style';
import { isLocalDate, isLocalTime, parts, type LocalDate } from '@/lib/time';

import { bsDayExists, isValidAnnualDay } from './annual';
import { CATEGORIES, DATE_KINDS } from './types';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Keep this under ${max} characters.` })
    .transform((v) => (v === '' ? null : v))
    .nullable();

/** When a yearly date's reminders arrive, unless the owner picks another time. */
export const DEFAULT_REMIND_TIME = '09:00';

/** How and when a yearly date reminds. */
const reminderFields = {
  alert_style: alertStyleSchema.default('notification'),
  remind_time: z
    .string()
    .refine(isLocalTime, { error: 'Pick a valid time.' })
    .default(DEFAULT_REMIND_TIME),
};

/**
 * Day, month and an optional year, in AD or the Nepali calendar (BS). An AD
 * year can't be before 1900; a BS year must be within the Nepali table.
 */
export const annualDateSchema = z
  .object({
    calendar: z.enum(['ad', 'bs']).default('ad'),
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(32),
    year: z.number().int().min(1900, { error: 'Pick a year from 1900.' }).nullable().default(null),
  })
  .refine((d) => isValidAnnualDay(d.month, d.day, d.calendar), {
    error: 'That day isn’t in that month.',
  })
  .refine(
    (d) =>
      d.calendar !== 'ad' || d.year === null || d.month !== 2 || d.day !== 29 || isLeap(d.year),
    { error: 'That year had no 29 February.' },
  )
  .refine(
    (d) =>
      d.calendar !== 'bs' || d.year === null || (d.year >= BS_FIRST_YEAR && d.year <= BS_LAST_YEAR),
    { error: `Pick a year from ${BS_FIRST_YEAR} to ${BS_LAST_YEAR} BS.` },
  )
  .refine((d) => d.calendar !== 'bs' || d.year === null || bsDayExists(d.month, d.day, d.year), {
    error: 'That month had fewer days that year.',
  });

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** Whether a full date (with its year) is after today. */
export const isAfter = (
  d: { month: number; day: number; year: number | null; calendar?: CalendarKind },
  today: LocalDate,
) => {
  if (d.year === null) return false;
  if (d.calendar === 'bs') {
    const ad = bsToAd({ year: d.year, month: d.month, day: d.day });
    return ad !== null && ad > today;
  }
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}` > today;
};

/** What the person form submits. `today` stops a birthday in the future. */
export const personInputSchema = (today: LocalDate) =>
  z.object({
    name: z
      .string()
      .trim()
      .min(1, { error: 'Give them a name.' })
      .max(100, { error: 'Keep the name under 100 characters.' }),
    relationship: optionalText(50).default(null),
    category: z.enum(CATEGORIES).default('other'),
    phone: optionalText(40)
      .refine((v) => v === null || /^[+()\d\s.-]{3,40}$/.test(v), {
        error: 'Use digits, spaces and + ( ) - only.',
      })
      .default(null),
    email: optionalText(254)
      .refine((v) => v === null || z.email().safeParse(v).success, {
        error: 'That doesn’t look like an email address.',
      })
      .default(null),
    notes: optionalText(5000).default(null),
    birthday: annualDateSchema
      .refine((d) => !isAfter(d, today), { error: 'That birthday is in the future.' })
      .nullable()
      .default(null),
    /** The birthday's reminder; ignored without a birthday. */
    birthday_reminder: z.object(reminderFields).optional(),
  });

export type PersonInput = z.input<ReturnType<typeof personInputSchema>>;
export type PersonData = z.output<ReturnType<typeof personInputSchema>>;

/** An anniversary or a custom date. A custom date needs a name. */
export const dateInputSchema = z
  .object({
    kind: z.enum(DATE_KINDS).exclude(['birthday']),
    label: optionalText(60).default(null),
    date: annualDateSchema,
    ...reminderFields,
  })
  .refine((d) => d.kind !== 'custom' || d.label !== null, {
    error: 'Give the date a name.',
    path: ['label'],
  })
  .transform((d) => (d.kind === 'custom' ? d : { ...d, label: null }));

export type DateInput = z.input<typeof dateInputSchema>;
export type DateData = z.output<typeof dateInputSchema>;

/** "Last in touch" is a real day, today or before. */
export const lastContactSchema = (today: LocalDate) =>
  z
    .string()
    .refine(isLocalDate, { error: 'Pick a valid date.' })
    .refine((d) => d <= today, { error: 'That day hasn’t happened yet.' })
    .refine((d) => parts(d)[0] >= 1900, { error: 'Pick a later date.' });
