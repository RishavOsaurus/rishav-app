import { formatDate } from '@/lib/calendar/format';
import type { CalendarKind } from '@/lib/calendar/preference';
import { toLocalDate } from '@/lib/time';

export type RunningVersion = {
  version: string;
  build: string;
  inExpoGo: boolean;
  /** When the running update was published; null when the app runs as it was installed. */
  updatedAt: Date | null;
};

const pad = (n: number) => String(n).padStart(2, '0');

/** What Profile → About says about the app that is running. */
export function versionLines(
  running: RunningVersion,
  cal: CalendarKind = 'ad',
): { version: string; source: string } {
  const version = `Version ${running.version} (${running.build})`;
  if (running.inExpoGo) return { version, source: 'Running in Expo Go, for testing.' };
  if (!running.updatedAt) return { version, source: 'As installed, no updates since.' };
  const at = running.updatedAt;
  const day = formatDate(toLocalDate(at), cal, 'dayMonthYear');
  return { version, source: `Updated ${day}, ${pad(at.getHours())}:${pad(at.getMinutes())}.` };
}
