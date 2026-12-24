import { Card } from './card';
import { EmptyState } from './empty-state';
import { Screen } from './screen';

/** For a page whose item was deleted, here or on another phone. */
export function Gone({ what }: { what: string }) {
  return (
    <Screen>
      <Card padded={false}>
        <EmptyState title={`This ${what} is gone`} description="It may have been deleted." />
      </Card>
    </Screen>
  );
}
