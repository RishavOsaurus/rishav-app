import { router, useLocalSearchParams } from 'expo-router';
import { Alert } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';

import { PersonForm } from '../components/person-form';
import { deletePerson, updatePerson } from '../data/people-repo';
import type { PersonData } from '../domain/schema';
import { usePerson } from '../hooks/use-people';

export function PersonEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: person, isPending } = usePerson(id);
  const save = usePlanWrite((db, data: PersonData) => updatePerson(db, id, data));
  const remove = usePlanWrite((db) => deletePerson(db, id));

  if (isPending) return <Screen>{null}</Screen>;
  if (!person) {
    return (
      <Screen>
        <Card padded={false}>
          <EmptyState title="This person is gone" description="They may have been deleted." />
        </Card>
      </Screen>
    );
  }

  const confirmDelete = () =>
    Alert.alert(`Delete ${person.name}?`, 'Their birthday, dates and reminders go with them.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await remove.mutateAsync(undefined);
          router.dismiss(2);
        },
      },
    ]);

  const b = person.birthday;
  return (
    <Screen>
      <PersonForm
        submitLabel="Save changes"
        defaults={{
          name: person.name,
          relationship: person.relationship,
          category: person.category,
          phone: person.phone,
          email: person.email,
          notes: person.notes,
          birthday: b ? { calendar: b.calendar, month: b.month, day: b.day, year: b.year } : null,
          birthday_reminder: b
            ? { alert_style: b.alert_style, remind_time: b.remind_time }
            : undefined,
        }}
        onSubmit={async (data) => {
          await save.mutateAsync(data);
          router.back();
        }}
      />
      <Button title="Delete person" variant="destructive" onPress={confirmDelete} />
    </Screen>
  );
}
