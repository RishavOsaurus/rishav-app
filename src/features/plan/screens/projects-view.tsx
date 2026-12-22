import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Icon } from '@/components/icon';
import { useTheme } from '@/theme';

import { ProjectCard } from '../components/project-card';
import { useProjects } from '../hooks/use-plan';

export function ProjectsView() {
  const { colors } = useTheme();
  const [showArchived, setShowArchived] = useState(false);
  const { data: projects = [], isPending } = useProjects(showArchived);
  if (isPending) return null;

  return (
    <View className="gap-md">
      {projects.length === 0 && !showArchived ? (
        <Card padded={false}>
          <EmptyState
            icon={<Icon name="folder" color={colors.ink} size={26} />}
            title="No projects yet"
            description="A project groups tasks toward one bigger thing, like moving flat, and shows how far along it is."
          />
        </Card>
      ) : (
        projects.map((project) => <ProjectCard key={project.id} project={project} />)
      )}
      <Button title="New project" variant="outline" onPress={() => router.push('/project/new')} />
      <Button
        title={showArchived ? 'Hide archived projects' : 'Show archived projects'}
        variant="ghost"
        onPress={() => setShowArchived((v) => !v)}
      />
    </View>
  );
}
