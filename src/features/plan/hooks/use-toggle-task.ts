import { setTaskDone } from '../data/tasks-repo';
import type { TaskListItem } from '../domain/types';
import { usePlanWrite } from './use-plan';

/** Ticks a task done or not done (creating the next one for repeating tasks). */
export function useToggleTask() {
  const write = usePlanWrite((db, task: Pick<TaskListItem, 'id' | 'completed_at'>) =>
    setTaskDone(db, task.id, task.completed_at === null),
  );
  return (task: Pick<TaskListItem, 'id' | 'completed_at'>) => write.mutate(task);
}
