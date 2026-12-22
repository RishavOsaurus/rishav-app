import { Checklist } from '@/components/checklist';

import {
  addSubtask,
  deleteSubtask,
  moveSubtask,
  renameSubtask,
  setSubtaskDone,
} from '../data/subtasks-repo';
import { subtaskTitleSchema } from '../domain/schema';
import { usePlanWrite, useSubtasks } from '../hooks/use-plan';

/** Checks a step's title with the given schema, for Checklist. */
export function checkTitle(schema: typeof subtaskTitleSchema) {
  return (title: string) => {
    const parsed = schema.safeParse(title);
    return parsed.success
      ? ({ ok: true, title: parsed.data } as const)
      : ({ ok: false, error: parsed.error.issues[0]?.message ?? 'Check the title.' } as const);
  };
}

/** A task's checklist: tick, reorder, delete, and add new steps. Saves as you go. */
export function SubtaskList({ taskId }: { taskId: string }) {
  const { data: subtasks = [] } = useSubtasks(taskId);
  const add = usePlanWrite((db, title: string) => addSubtask(db, taskId, title));
  const tick = usePlanWrite((db, a: { id: string; done: boolean }) =>
    setSubtaskDone(db, a.id, a.done),
  );
  const move = usePlanWrite((db, a: { id: string; dir: -1 | 1 }) => moveSubtask(db, a.id, a.dir));
  const remove = usePlanWrite((db, id: string) => deleteSubtask(db, id));
  const rename = usePlanWrite((db, a: { id: string; title: string }) =>
    renameSubtask(db, a.id, a.title),
  );

  return (
    <Checklist
      items={subtasks}
      check={checkTitle(subtaskTitleSchema)}
      onAdd={(title) => add.mutate(title)}
      onToggle={(id, done) => tick.mutate({ id, done })}
      onMove={(id, dir) => move.mutate({ id, dir })}
      onRemove={(id) => remove.mutate(id)}
      onRename={(id, title) => rename.mutate({ id, title })}
      placeholder="e.g. Book the van"
    />
  );
}
