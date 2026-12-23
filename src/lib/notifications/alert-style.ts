import { z } from 'zod';

/** How a reminder arrives: a notification that dings once, or an alarm that rings until answered. */
export const ALERT_STYLES = ['notification', 'alarm'] as const;
export type AlertStyle = (typeof ALERT_STYLES)[number];

export const alertStyleSchema = z.enum(ALERT_STYLES);
