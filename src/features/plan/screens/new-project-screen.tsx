import { router } from 'expo-router';

import { Screen } from '@/components/screen';

import { ProjectForm } from '../components/project-form';
import { createProject } from '../data/projects-repo';
import { usePlanWrite } from '../hooks/use-plan';

export function NewProjectScreen() {
  const create = usePlanWrite(createProject);
  return (
    <Screen>
      <ProjectForm
        submitLabel="Create project"
        defaults={{ name: '' }}
        onSubmit={async (data) => {
          const project = await create.mutateAsync(data);
          router.replace({ pathname: '/project/[id]', params: { id: project.id } });
        }}
      />
    </Screen>
  );
}
