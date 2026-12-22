import { router } from 'expo-router';
import { Alert } from 'react-native';

import { Screen } from '@/components/screen';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';

import { PersonForm } from '../components/person-form';
import { ContactsPermissionError, pickContact } from '../contacts';
import { createPerson } from '../data/people-repo';
import type { PersonData } from '../domain/schema';
import { personHref } from '../routes';

export function NewPersonScreen() {
  const create = usePlanWrite((db, data: PersonData) => createPerson(db, data));
  return (
    <Screen>
      <PersonForm
        submitLabel="Add person"
        defaults={{ name: '' }}
        pickContact={async () => {
          try {
            return await pickContact();
          } catch (error) {
            Alert.alert(
              error instanceof ContactsPermissionError
                ? 'Contacts not allowed'
                : 'Couldn’t open your contacts',
              error instanceof ContactsPermissionError
                ? `${error.message} You can still type them in.`
                : 'You can still type them in.',
            );
            return null;
          }
        }}
        onSubmit={async (data) => {
          const person = await create.mutateAsync(data);
          // Straight to their page, where other dates are added.
          router.replace(personHref(person.id));
        }}
      />
    </Screen>
  );
}
