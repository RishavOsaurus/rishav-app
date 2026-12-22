import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { ProgressBar } from '@/components/progress-bar';
import { ThemedText } from '@/components/themed-text';
import { useCalendar } from '@/lib/calendar/preference';
import { todayLocal } from '@/lib/time';

import type { ProjectListItem } from '../data/projects-repo';
import { relativeDayLabel } from '../domain/grouping';
import { progress } from '../domain/progress';
import { PROJECT_STATUS_LABELS } from '../domain/project-status';

/** A project with its progress; tap to open. */
export function ProjectCard({ project }: { project: ProjectListItem }) {
  const cal = useCalendar();
  const p = progress(project.tasks_done, project.tasks_total);
  const meta = [
    project.status === 'active' ? null : PROJECT_STATUS_LABELS[project.status],
    project.target_date
      ? `Target ${relativeDayLabel(project.target_date, todayLocal(), cal)}`
      : null,
  ].filter(Boolean);

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/project/[id]', params: { id: project.id } })}
      accessibilityRole="button"
      accessibilityLabel={[project.name, ...meta, p.label].join(', ')}
      className="gap-md rounded-lg border border-rim bg-surface p-lg active:bg-sunken"
    >
      <View className="flex-row items-baseline justify-between gap-md">
        <ThemedText variant="headline" numberOfLines={2} className="flex-1">
          {project.name}
        </ThemedText>
        <ThemedText variant="footnote" tone="muted">
          {p.label}
        </ThemedText>
      </View>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <ProgressBar value={p.ratio} label={p.label} />
      </View>
      {meta.length > 0 ? (
        <ThemedText variant="footnote" tone="muted">
          {meta.join(' · ')}
        </ThemedText>
      ) : null}
    </Pressable>
  );
}
