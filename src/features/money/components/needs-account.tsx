import { router } from 'expo-router';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

import { newAccountHref } from '../routes';

/** Shown instead of a money form while there's no account to use. */
export function NeedsAccount() {
  return (
    <Screen>
      <Card padded={false}>
        <EmptyState
          title="Add an account first"
          description="Every amount belongs to one: cash, a bank account or a wallet."
        >
          <Button title="Add an account" onPress={() => router.replace(newAccountHref)} />
        </EmptyState>
      </Card>
    </Screen>
  );
}
