import { router, type Href } from 'expo-router';

import { Card } from '@/components/card';
import { FormSection } from '@/components/form/fields';
import type { IconName } from '@/components/icon';
import { LinkRow } from '@/components/link-row';
import { ThemedText } from '@/components/themed-text';
import { readList } from '@/lib/tags';

export function Tags({ json }: { json: string | null }) {
  const tags = readList(json);
  if (tags.length === 0) return null;
  return <ThemedText tone="muted">{tags.map((t) => `#${t}`).join('  ')}</ThemedText>;
}

/** Linked things, each opening its own page. Nothing when there are none. */
export function LinkedRows({
  title,
  icon,
  items,
}: {
  title: string;
  icon: IconName;
  items: readonly { id: string; label: string; href: Href }[];
}) {
  if (items.length === 0) return null;
  return (
    <FormSection title={title}>
      <Card padded={false} className="p-xs">
        {items.map((i) => (
          <LinkRow key={i.id} icon={icon} title={i.label} onPress={() => router.push(i.href)} />
        ))}
      </Card>
    </FormSection>
  );
}
