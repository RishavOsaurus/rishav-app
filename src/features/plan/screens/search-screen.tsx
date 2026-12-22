import { useDeferredValue, useState } from 'react';
import { View } from 'react-native';

import { ChoicePills } from '@/components/choice-pills';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';

import { TaskRow } from '../components/task-row';
import type { TaskFilters } from '../data/tasks-repo';
import { PRIORITY_LABELS, type Priority } from '../domain/types';
import { useProjects, useTaskSearch } from '../hooks/use-plan';
import { useToggleTask } from '../hooks/use-toggle-task';

type Status = NonNullable<TaskFilters['status']>;

/** Find any task by words in its title or notes, narrowed by priority, project and status. */
export function SearchScreen() {
  const [text, setText] = useState('');
  const [status, setStatus] = useState<Status>('open');
  const [priority, setPriority] = useState<Priority | -1>(-1);
  const [projectId, setProjectId] = useState('');
  const { data: projects = [] } = useProjects(true);
  const toggle = useToggleTask();
  const focusRef = useFocusAfterOpen();

  // Typing stays responsive; the query follows a beat behind.
  const query = useDeferredValue(text);
  const filters: TaskFilters = {
    text: query,
    status,
    priority: priority === -1 ? null : priority,
    projectId: projectId || null,
  };
  const { data: results = [], isPending } = useTaskSearch(filters);
  const hasFilter = query.trim() !== '' || priority !== -1 || projectId !== '';

  return (
    <Screen>
      <TextField
        label="Search"
        value={text}
        onChangeText={setText}
        placeholder="Words in a title or notes"
        ref={focusRef}
        returnKeyType="search"
        clearButtonMode="while-editing"
        autoCorrect={false}
      />
      <View className="gap-md">
        <ChoicePills
          label="Status"
          value={status}
          onChange={setStatus}
          choices={[
            { value: 'open', label: 'To do' },
            { value: 'done', label: 'Done' },
            { value: 'all', label: 'All' },
          ]}
        />
        <ChoicePills
          label="Priority"
          scroll
          value={priority}
          onChange={setPriority}
          choices={[
            { value: -1, label: 'Any priority' },
            ...([3, 2, 1] as const).map((p) => ({ value: p, label: PRIORITY_LABELS[p] })),
          ]}
        />
        {projects.length > 0 ? (
          <ChoicePills
            label="Project"
            scroll
            value={projectId}
            onChange={setProjectId}
            choices={[
              { value: '', label: 'Any project' },
              ...projects.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />
        ) : null}
      </View>

      {isPending ? null : results.length === 0 ? (
        <ThemedText tone="muted" className="text-center" accessibilityLiveRegion="polite">
          {hasFilter ? 'No tasks match.' : 'No tasks here yet.'}
        </ThemedText>
      ) : (
        <View className="gap-sm">
          <ThemedText variant="footnote" tone="muted" accessibilityLiveRegion="polite">
            {results.length === 1 ? '1 task' : `${results.length} tasks`}
          </ThemedText>
          {results.map((task) => (
            <TaskRow key={task.id} task={task} onToggle={toggle} />
          ))}
        </View>
      )}
    </Screen>
  );
}
