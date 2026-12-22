import type { Db } from '@/lib/db/database';
import { newId } from '@/lib/ids';
import { saveAndQueue } from '@/lib/sync/outbox';
import { nowIso } from '@/lib/time';

import type { ProjectData } from '../domain/schema';
import type { ProjectRow, TaskRow } from '../domain/types';
import { softDeleteTask } from './tasks-repo';

export type ProjectListItem = ProjectRow & { tasks_done: number; tasks_total: number };

const LIST_SELECT = `
  SELECT p.*,
    (SELECT count(*) FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.completed_at IS NOT NULL) AS tasks_done,
    (SELECT count(*) FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL) AS tasks_total
  FROM projects p`;

/** Projects, active ones first, then by name. Archived ones only when asked. */
export function listProjects(db: Db, includeArchived = false): Promise<ProjectListItem[]> {
  return db.all<ProjectListItem>(
    `${LIST_SELECT} WHERE p.deleted_at IS NULL ${includeArchived ? '' : "AND p.status != 'archived'"}
     ORDER BY CASE p.status WHEN 'active' THEN 0 WHEN 'on_hold' THEN 1 WHEN 'done' THEN 2 ELSE 3 END, p.name COLLATE NOCASE`,
  );
}

export function getProject(db: Db, id: string): Promise<ProjectListItem | null> {
  return db.get<ProjectListItem>(`${LIST_SELECT} WHERE p.id = ? AND p.deleted_at IS NULL`, [id]);
}

export async function createProject(
  db: Db,
  data: ProjectData,
  now = new Date(),
): Promise<ProjectRow> {
  const at = nowIso(now);
  const row: ProjectRow = {
    id: newId(),
    ...data,
    created_at: at,
    updated_at: at,
    deleted_at: null,
  };
  await db.transaction((tx) => saveAndQueue(tx, 'projects', row, 'insert', now));
  return row;
}

export async function updateProject(
  db: Db,
  id: string,
  data: ProjectData,
  now = new Date(),
): Promise<ProjectRow> {
  return db.transaction(async (tx) => {
    const current = await tx.get<ProjectRow>(
      'SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) throw new Error('That project no longer exists.');
    const row: ProjectRow = { ...current, ...data, updated_at: nowIso(now) };
    await saveAndQueue(tx, 'projects', row, 'update', now);
    return row;
  });
}

/**
 * Deletes a project. Its tasks are either deleted with it, or kept and moved
 * out of the project ("keep"). Either way it all happens at once.
 */
export async function deleteProject(
  db: Db,
  id: string,
  tasks: 'keep' | 'delete',
  now = new Date(),
): Promise<void> {
  await db.transaction(async (tx) => {
    const current = await tx.get<ProjectRow>(
      'SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL',
      [id],
    );
    if (!current) return;
    const at = nowIso(now);
    const owned = await tx.all<TaskRow>(
      'SELECT * FROM tasks WHERE project_id = ? AND deleted_at IS NULL',
      [id],
    );
    for (const task of owned) {
      if (tasks === 'delete') await softDeleteTask(tx, task.id, now);
      else
        await saveAndQueue(
          tx,
          'tasks',
          { ...task, project_id: null, updated_at: at },
          'update',
          now,
        );
    }
    await saveAndQueue(
      tx,
      'projects',
      { ...current, deleted_at: at, updated_at: at },
      'delete',
      now,
    );
  });
}
