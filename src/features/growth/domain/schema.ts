import { z } from 'zod';

import { alertStyleSchema } from '@/lib/notifications/alert-style';
import { isLocalDate, isLocalTime } from '@/lib/time';

const localDate = z.string().refine(isLocalDate, { error: 'Pick a valid date.' });
const localTime = z.string().refine(isLocalTime, { error: 'Pick a valid time.' });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Keep this under ${max} characters.` })
    .transform((v) => (v === '' ? null : v))
    .nullable();

export const habitScheduleSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('daily') }),
  z.object({
    kind: z.literal('weekdays'),
    days: z
      .array(z.number().int().min(0).max(6))
      .min(1, { error: 'Pick at least one day.' })
      .readonly(),
  }),
  z.object({
    kind: z.literal('per_week'),
    times: z
      .number({ error: 'Enter a number from 1 to 7.' })
      .int({ error: 'Enter a whole number.' })
      .min(1, { error: 'At least once a week.' })
      .max(7, { error: 'At most 7 times a week.' }),
  }),
]);

/** What the habit form submits. target 1 = a simple tick. */
export const habitInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, { error: 'Give it a name.' })
      .max(100, { error: 'Keep the name under 100 characters.' }),
    description: optionalText(2000).default(null),
    target: z
      .number({ error: 'Enter a number.' })
      .int({ error: 'Enter a whole number.' })
      .min(1)
      .max(999, { error: 'At most 999.' })
      .default(1),
    unit: optionalText(20).default(null),
    schedule: habitScheduleSchema.default({ kind: 'daily' }),
    reminder_time: localTime.nullable().default(null),
    alert_style: alertStyleSchema.default('notification'),
  })
  .transform((h) => (h.target === 1 ? { ...h, unit: null } : h));

export type HabitInput = z.input<typeof habitInputSchema>;
export type HabitData = z.output<typeof habitInputSchema>;

const title = z
  .string()
  .trim()
  .min(1, { error: 'Give it a title.' })
  .max(200, { error: 'Keep the title under 200 characters.' });

export const goalInputSchema = z
  .object({
    /** The owner's calendar when saved: a month or year goal is dated in it. */
    calendar: z.enum(['ad', 'bs']).optional(),
    title,
    description: optionalText(5000).default(null),
    timeframe: z.enum(['month', 'year', 'long']).default('month'),
    start_date: localDate.nullable().default(null),
    target_date: localDate.nullable().default(null),
    target_count: z
      .number({ error: 'Enter a number.' })
      .int({ error: 'Enter a whole number.' })
      .min(1, { error: 'At least 1.' })
      .max(1_000_000, { error: 'That number is too big.' })
      .nullable()
      .default(null),
    unit: optionalText(20).default(null),
  })
  .refine((g) => !g.start_date || !g.target_date || g.start_date <= g.target_date, {
    error: 'The target date must be on or after the start date.',
    path: ['target_date'],
  })
  .transform((g) => (g.target_count === null ? { ...g, unit: null } : g));

export type GoalInput = z.input<typeof goalInputSchema>;
export type GoalData = z.output<typeof goalInputSchema>;

export const milestoneTitleSchema = title;

export const resolutionInputSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  /** The year's calendar; AD when not said. */
  calendar: z.enum(['ad', 'bs']).optional(),
  title,
  description: optionalText(5000).default(null),
  goal_id: z.uuid().nullable().default(null),
  habit_ids: z.array(z.uuid()).max(50).default([]),
});

export type ResolutionInput = z.input<typeof resolutionInputSchema>;
export type ResolutionData = z.output<typeof resolutionInputSchema>;
