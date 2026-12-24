import { usePlanQuery } from '@/features/plan/hooks/use-plan';
import type { LocalDate } from '@/lib/time';

import { getDate, listDates } from '../data/dates-repo';
import { getPerson, listPeople } from '../data/people-repo';
import { allDates, hasPeople, listUpcoming } from '../data/upcoming-repo';
import { datesBetween } from '../domain/annual';

// Every query sits under ['plan', 'people', …], so usePlanWrite refreshes them too.
export const usePeople = () => usePlanQuery(['people', 'list'], (db) => listPeople(db));
export const usePerson = (id: string) =>
  usePlanQuery(['people', 'person', id], (db) => getPerson(db, id));
export const usePersonDates = (id: string) =>
  usePlanQuery(['people', 'dates', id], (db) => listDates(db, id));
export const useImportantDate = (id: string | undefined) =>
  usePlanQuery(['people', 'date', id ?? ''], (db) =>
    id ? getDate(db, id) : Promise.resolve(null),
  );
export const useDatesBetween = (from: LocalDate, to: LocalDate) =>
  usePlanQuery(['people', 'between', from, to], async (db) =>
    datesBetween(await allDates(db), from, to),
  );
export const useUpcoming = (today: LocalDate, days?: number) =>
  usePlanQuery(['people', 'upcoming', today, days ?? 'all'], async (db) => ({
    items: await listUpcoming(db, days, today),
    any: await hasPeople(db),
  }));
