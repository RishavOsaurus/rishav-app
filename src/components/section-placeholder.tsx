import { useTheme } from '@/theme';

import { Card } from './card';
import { EmptyState } from './empty-state';
import { Icon, type IconName } from './icon';
import { Screen } from './screen';
import { TabHeader } from './tab-header';

type SectionPlaceholderProps = {
  title: string;
  icon: IconName;
  heading: string;
  description: string;
};

/** A tab whose feature hasn't been built yet: says honestly what will live here. */
export function SectionPlaceholder({ title, icon, heading, description }: SectionPlaceholderProps) {
  const { colors } = useTheme();
  return (
    <Screen edges={['top']}>
      <TabHeader title={title} />
      <Card padded={false}>
        <EmptyState
          icon={<Icon name={icon} color={colors.ink} size={26} />}
          title={heading}
          description={description}
        />
      </Card>
    </Screen>
  );
}
