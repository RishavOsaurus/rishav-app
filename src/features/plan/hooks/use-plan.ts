import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getAppDb } from '@/lib/db/app-db';
import type { Db } from '@/lib/db/database';
import { notifyLocalChange } from '@/lib/local-changes';
import type { LocalDate } from '@/lib/time';

import { getProject, listProjects } from '../data/projects-repo';
import { listReminders } from '../data/reminders-repo';
import { listSubtasks } from '../data/subtasks-repo';
import {
  doneTaskCountsByDay,
  getTask,
  listCompletedTasks,
  listDoneOn,
  listOpenTasks,
  listProjectTasks,
  listTasksOn,
  openTaskCountsByDay,
  searchTasks,
  type TaskFilters,
} from '../data/tasks-repo';

/** Every Plan query lives under this key, so one invalidation refreshes them all. */
export const PLAN_KEY = ['plan'] as const;

export const usePlanQuery = <T>(key: readonly unknown[], fn: (db: Db) => Promise<T>) =>
  useQuery({ queryKey: [...PLAN_KEY, ...key], queryFn: () => fn(getAppDb()) });

export const useOpenTasks = () => usePlanQuery(['open'], listOpenTasks);
export const useCompletedTasks = () => usePlanQuery(['completed'], (db) => listCompletedTasks(db));
export const useTask = (id: string) => usePlanQuery(['task', id], (db) => getTask(db, id));
export const useSubtasks = (taskId: string) =>
  usePlanQuery(['subtasks', taskId], (db) => listSubtasks(db, taskId));
export const useReminders = (taskId: string) =>
  usePlanQuery(['reminders', taskId], (db) => listReminders(db, taskId));
export const useProjects = (includeArchived = false) =>
  usePlanQuery(['projects', includeArchived], (db) => listProjects(db, includeArchived));
export const useProject = (id: string) => usePlanQuery(['project', id], (db) => getProject(db, id));
export const useProjectTasks = (id: string) =>
  usePlanQuery(['project-tasks', id], (db) => listProjectTasks(db, id));
export const useTasksOn = (date: LocalDate) =>
  usePlanQuery(['on', date], (db) => listTasksOn(db, date));
export const useDoneOn = (date: LocalDate) =>
  usePlanQuery(['done-on', date], (db) => listDoneOn(db, date));
export const useMonthCounts = (from: LocalDate, to: LocalDate) =>
  usePlanQuery(['month', from, to], (db) => openTaskCountsByDay(db, from, to));
export const useMonthDone = (from: LocalDate, to: LocalDate) =>
  usePlanQuery(['month-done', from, to], (db) => doneTaskCountsByDay(db, from, to));
export const useTaskSearch = (filters: TaskFilters) =>
  usePlanQuery(['search', filters], (db) => searchTasks(db, filters));

/**
 * Runs a write against the local database, then refreshes every Plan screen
 * and tells background work (backup, reminders) that something changed.
 */
export function usePlanWrite<A, R>(write: (db: Db, args: A) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (args: A) => write(getAppDb(), args),
    onSuccess: async () => {
      notifyLocalChange();
      await client.invalidateQueries({ queryKey: PLAN_KEY });
    },
  });
}
