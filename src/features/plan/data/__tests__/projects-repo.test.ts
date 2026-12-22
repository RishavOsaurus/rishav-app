import { migrations } from '@/lib/db/migrations';

import { createTestDb } from '../../../../../jest/sqlite-node';
import { projectInputSchema, taskInputSchema } from '../../domain/schema';
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from '../projects-repo';
import { createTask, getTask, setTaskDone } from '../tasks-repo';

describe('projects repository (real SQLite)', () => {
  it('reports progress from its tasks', async () => {
    const db = await createTestDb(migrations);
    const project = await createProject(db, projectInputSchema.parse({ name: 'Move flat' }));
    const a = await createTask(
      db,
      taskInputSchema.parse({ title: 'Pack', project_id: project.id }),
    );
    await createTask(db, taskInputSchema.parse({ title: 'Book van', project_id: project.id }));
    await setTaskDone(db, a.id, true);
    expect(await getProject(db, project.id)).toMatchObject({
      name: 'Move flat',
      tasks_done: 1,
      tasks_total: 2,
    });
  });

  it('lists active projects first and hides archived ones unless asked', async () => {
    const db = await createTestDb(migrations);
    await createProject(db, projectInputSchema.parse({ name: 'Zeta', status: 'done' }));
    await createProject(db, projectInputSchema.parse({ name: 'beta' }));
    await createProject(db, projectInputSchema.parse({ name: 'Alpha' }));
    await createProject(db, projectInputSchema.parse({ name: 'Old', status: 'archived' }));
    expect((await listProjects(db)).map((p) => p.name)).toEqual(['Alpha', 'beta', 'Zeta']);
    expect(await listProjects(db, true)).toHaveLength(4);
  });

  it('deletes a project but keeps its tasks when asked', async () => {
    const db = await createTestDb(migrations);
    const project = await createProject(db, projectInputSchema.parse({ name: 'P' }));
    const task = await createTask(
      db,
      taskInputSchema.parse({ title: 'T', project_id: project.id }),
    );
    await deleteProject(db, project.id, 'keep');
    expect(await getProject(db, project.id)).toBeNull();
    expect(await getTask(db, task.id)).toMatchObject({ project_id: null });
  });

  it('deletes a project together with its tasks when asked', async () => {
    const db = await createTestDb(migrations);
    const project = await createProject(db, projectInputSchema.parse({ name: 'P' }));
    const task = await createTask(
      db,
      taskInputSchema.parse({ title: 'T', project_id: project.id }),
    );
    await deleteProject(db, project.id, 'delete');
    expect(await getTask(db, task.id)).toBeNull();
  });

  it('updates a project', async () => {
    const db = await createTestDb(migrations);
    const project = await createProject(db, projectInputSchema.parse({ name: 'P' }));
    await updateProject(
      db,
      project.id,
      projectInputSchema.parse({ name: 'P2', status: 'on_hold' }),
    );
    expect(await getProject(db, project.id)).toMatchObject({ name: 'P2', status: 'on_hold' });
  });
});
