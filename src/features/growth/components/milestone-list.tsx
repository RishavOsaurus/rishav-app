import { Checklist } from '@/components/checklist';
import { checkTitle } from '@/features/plan/components/subtask-list';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';

import {
  addMilestone,
  deleteMilestone,
  moveMilestone,
  renameMilestone,
  setMilestoneDone,
} from '../data/milestones-repo';
import { milestoneTitleSchema } from '../domain/schema';
import { useMilestones } from '../hooks/use-growth';

/** A goal's steps: tick, rename, reorder, delete and add. Saves as you go. */
export function MilestoneList({ goalId }: { goalId: string }) {
  const { data: items = [] } = useMilestones(goalId);
  const add = usePlanWrite((db, title: string) => addMilestone(db, goalId, title));
  const tick = usePlanWrite((db, a: { id: string; done: boolean }) =>
    setMilestoneDone(db, a.id, a.done),
  );
  const move = usePlanWrite((db, a: { id: string; dir: -1 | 1 }) => moveMilestone(db, a.id, a.dir));
  const remove = usePlanWrite((db, id: string) => deleteMilestone(db, id));
  const rename = usePlanWrite((db, a: { id: string; title: string }) =>
    renameMilestone(db, a.id, a.title),
  );

  return (
    <Checklist
      items={items}
      check={checkTitle(milestoneTitleSchema)}
      onAdd={(title) => add.mutate(title)}
      onToggle={(id, done) => tick.mutate({ id, done })}
      onMove={(id, dir) => move.mutate({ id, dir })}
      onRemove={(id) => remove.mutate(id)}
      onRename={(id, title) => rename.mutate({ id, title })}
      placeholder="e.g. Get a learner licence"
    />
  );
}
