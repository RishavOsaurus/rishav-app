import { z } from 'zod';

import { isLocalDate, isLocalTime } from '@/lib/time';

const localDate = z.string().refine(isLocalDate, { error: 'Pick a valid date.' });
const localTime = z.string().refine(isLocalTime, { error: 'Pick a valid time.' });
const interval = z.number().int().min(1).max(365);

export const recurrenceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('daily'), interval }),
  z.object({
    kind: z.literal('weekly'),
    interval,
    weekdays: z
      .array(z.number().int().min(0).max(6))
      .min(1, { error: 'Pick at least one day.' })
      .readonly(),
  }),
  z.object({ kind: z.literal('monthly'), interval, calendar: z.literal('bs').optional() }),
  z.object({ kind: z.literal('yearly'), interval, calendar: z.literal('bs').optional() }),
]);

const title = z
  .string()
  .trim()
  .min(1, { error: 'Give it a title.' })
  .max(200, { error: 'Keep the title under 200 characters.' });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Keep this under ${max} characters.` })
    .transform((v) => (v === '' ? null : v))
    .nullable();

/** What a task form submits. Optional fields may be null. */
export const taskInputSchema = z
  .object({
    title,
    description: optionalText(5000).default(null),
    due_date: localDate.nullable().default(null),
    due_time: localTime.nullable().default(null),
    priority: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).default(0),
    project_id: z.uuid().nullable().default(null),
    recurrence: recurrenceSchema.nullable().default(null),
  })
  .refine((t) => t.due_time === null || t.due_date !== null, {
    error: 'Pick a date before a time.',
    path: ['due_time'],
  })
  .refine((t) => t.recurrence === null || t.due_date !== null, {
    error: 'A repeating task needs a due date.',
    path: ['recurrence'],
  });

export type TaskInput = z.input<typeof taskInputSchema>;
export type TaskData = z.output<typeof taskInputSchema>;

export const projectInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, { error: 'Give it a name.' })
      .max(120, { error: 'Keep the name under 120 characters.' }),
    description: optionalText(2000).default(null),
    start_date: localDate.nullable().default(null),
    target_date: localDate.nullable().default(null),
    status: z.enum(['active', 'on_hold', 'done', 'archived']).default('active'),
  })
  .refine((p) => !p.start_date || !p.target_date || p.start_date <= p.target_date, {
    error: 'The target date must be on or after the start date.',
    path: ['target_date'],
  });

export type ProjectInput = z.input<typeof projectInputSchema>;
export type ProjectData = z.output<typeof projectInputSchema>;

export const subtaskTitleSchema = title;
