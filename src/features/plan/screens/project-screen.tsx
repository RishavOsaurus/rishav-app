import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';

import { ProjectForm } from '../components/project-form';
import { Section } from '../components/task-form';
import { TaskRow } from '../components/task-row';
import { deleteProject, updateProject } from '../data/projects-repo';
import { progress } from '../domain/progress';
import type { ProjectData } from '../domain/schema';
import { usePlanWrite, useProject, useProjectTasks } from '../hooks/use-plan';
import { useToggleTask } from '../hooks/use-toggle-task';

/** One project: progress, its tasks, add a task to it, edit and delete. */
export function ProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: project, isPending } = useProject(id);
  const { data: tasks = [] } = useProjectTasks(id);
  const [editing, setEditing] = useState(false);
  const toggle = useToggleTask();
  const save = usePlanWrite((db, data: ProjectData) => updateProject(db, id, data));
  const remove = usePlanWrite((db, keep: 'keep' | 'delete') => deleteProject(db, id, keep));

  if (isPending) return <Screen>{null}</Screen>;
  if (!project) {
    return (
      <Screen>
        <Card padded={false}>
          <EmptyState title="This project is gone" description="It may have been deleted." />
        </Card>
      </Screen>
    );
  }

  const p = progress(project.tasks_done, project.tasks_total);
  const removeAnd = (choice: 'keep' | 'delete') => async () => {
    await remove.mutateAsync(choice);
    router.back();
  };
  const confirmDelete = () =>
    Alert.alert(
      'Delete this project?',
      project.tasks_total > 0
        ? 'Keep its tasks (they lose the project) or delete them too?'
        : undefined,
      project.tasks_total > 0
        ? [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Keep its tasks', onPress: removeAnd('keep') },
            { text: 'Delete tasks too', style: 'destructive', onPress: removeAnd('delete') },
          ]
        : [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: removeAnd('delete') },
          ],
    );

  if (editing) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Edit project' }} />
        <ProjectForm
          submitLabel="Save changes"
          defaults={project}
          onSubmit={async (data) => {
            await save.mutateAsync(data);
            setEditing(false);
          }}
        />
        <Button title="Cancel" variant="ghost" onPress={() => setEditing(false)} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: '' }} />
      <View className="gap-md">
        <ThemedText variant="title" accessibilityRole="header">
          {project.name}
        </ThemedText>
        {project.description ? <ThemedText tone="muted">{project.description}</ThemedText> : null}
        <ProgressBar value={p.ratio} label={p.label} />
        <ThemedText variant="footnote" tone="muted">
          {p.label}
        </ThemedText>
      </View>

      <Section title="Tasks">
        {tasks.length === 0 ? (
          <ThemedText tone="muted">No tasks in this project yet.</ThemedText>
        ) : (
          <View className="gap-sm">
            {tasks.map((task) => (
              <TaskRow key={task.id} task={task} onToggle={toggle} />
            ))}
          </View>
        )}
        <Button
          title="Add a task"
          variant="outline"
          onPress={() => router.push({ pathname: '/task/new', params: { project: project.id } })}
        />
      </Section>

      <View className="gap-sm">
        <Button title="Edit project" variant="secondary" onPress={() => setEditing(true)} />
        <Button title="Delete project" variant="destructive" onPress={confirmDelete} />
      </View>
    </Screen>
  );
}
