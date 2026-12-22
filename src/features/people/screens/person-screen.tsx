import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, Linking, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DateField } from '@/components/date-field';
import { EmptyState } from '@/components/empty-state';
import { IconButton } from '@/components/icon-button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Section } from '@/features/plan/components/task-form';
import { relativeDayLabel } from '@/features/plan/domain/grouping';
import { usePlanWrite } from '@/features/plan/hooks/use-plan';
import { useCalendar } from '@/lib/calendar/preference';
import type { LocalDate } from '@/lib/time';
import { useToday } from '@/lib/use-today';
import { useTheme } from '@/theme';

import { Avatar } from '../components/avatar';
import { DateRow } from '../components/date-row';
import { setDateRemind } from '../data/dates-repo';
import { setLastContact, setPersonRemind } from '../data/people-repo';
import { CATEGORY_LABELS } from '../domain/types';
import { usePerson, usePersonDates } from '../hooks/use-people';
import { personDateHref, personEditHref } from '../routes';

const open = (url: string) =>
  Linking.openURL(url).catch(() =>
    Alert.alert('Couldn’t open that', 'This phone has no app for it.'),
  );

/** One person: how to reach them, their dates and reminders, last in touch. Pen to edit. */
export function PersonScreen() {
  const cal = useCalendar();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: person, isPending } = usePerson(id);
  const { data: dates = [] } = usePersonDates(id);
  const today = useToday();
  const { colors } = useTheme();
  const contact = usePlanWrite((db, day: LocalDate) => setLastContact(db, id, day));
  const remindPerson = usePlanWrite((db, on: boolean) => setPersonRemind(db, id, on));
  const remindDate = usePlanWrite((db, v: { dateId: string; on: boolean }) =>
    setDateRemind(db, v.dateId, v.on),
  );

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

  const about = [person.relationship, CATEGORY_LABELS[person.category]].filter(Boolean).join(' · ');
  const dial = person.phone?.replace(/[^\d+]/g, '') ?? '';
  const remindOff = person.remind === 0;
  const allDates = person.birthday ? [person.birthday, ...dates] : dates;
  const setContact = (day: LocalDate) =>
    contact.mutateAsync(day).catch((e: Error) => Alert.alert('Not saved', e.message));

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <IconButton
              icon="pencil"
              label={`Edit ${person.name}`}
              onPress={() => router.push(personEditHref(id))}
            />
          ),
        }}
      />

      <View className="items-center gap-sm">
        <Avatar id={person.id} name={person.name} size="lg" />
        <ThemedText variant="title" accessibilityRole="header" className="text-center">
          {person.name}
        </ThemedText>
        <ThemedText tone="muted">{about}</ThemedText>
      </View>

      {person.phone || person.email ? (
        <View className="flex-row flex-wrap gap-sm">
          {person.phone ? (
            <>
              <Button
                title="Call"
                variant="secondary"
                size="compact"
                className="flex-1"
                accessibilityLabel={`Call ${person.name}`}
                onPress={() => void open(`tel:${dial}`)}
              />
              <Button
                title="Message"
                variant="secondary"
                size="compact"
                className="flex-1"
                accessibilityLabel={`Message ${person.name}`}
                onPress={() => void open(`sms:${dial}`)}
              />
            </>
          ) : null}
          {person.email ? (
            <Button
              title="Email"
              variant="secondary"
              size="compact"
              className="flex-1"
              accessibilityLabel={`Email ${person.name}`}
              onPress={() => void open(`mailto:${person.email}`)}
            />
          ) : null}
        </View>
      ) : null}

      <Card className="gap-md">
        <View className="gap-xs">
          <ThemedText variant="subhead" tone="muted">
            Last in touch
          </ThemedText>
          <ThemedText variant="headline">
            {person.last_contact
              ? relativeDayLabel(person.last_contact, today, cal)
              : 'Not noted yet'}
          </ThemedText>
        </View>
        {/* Its own row: beside the text it was squeezed and the label spilled past the pill. */}
        <Button
          title="Talked today"
          variant={person.last_contact === today ? 'outline' : 'primary'}
          disabled={person.last_contact === today}
          onPress={() => void setContact(today)}
        />
        <DateField
          label="Or pick a day"
          value={person.last_contact ?? today}
          display={person.last_contact ? relativeDayLabel(person.last_contact, today, cal) : 'Pick'}
          isDisabled={(d) => d > today}
          onChange={(d) => void setContact(d)}
        />
      </Card>

      <Section title="Dates">
        <Card className="gap-xs">
          {allDates.length === 0 ? (
            <ThemedText tone="muted">No birthday or dates yet.</ThemedText>
          ) : (
            allDates.map((d) => (
              <DateRow
                key={d.id}
                date={d}
                today={today}
                personRemindOff={remindOff}
                onPress={() =>
                  router.push(d.kind === 'birthday' ? personEditHref(id) : personDateHref(id, d.id))
                }
                onRemind={(on) => remindDate.mutate({ dateId: d.id, on })}
              />
            ))
          )}
          <Button
            title="Add a date"
            variant="ghost"
            accessibilityLabel={`Add an anniversary or other date for ${person.name}`}
            onPress={() => router.push(personDateHref(id))}
          />
        </Card>
        <View className="min-h-[44px] flex-row items-center justify-between gap-md px-xs">
          <View className="flex-1">
            <ThemedText>Reminders</ThemedText>
            <ThemedText variant="footnote" tone="muted">
              9:00 the day before and on the day
            </ThemedText>
          </View>
          <Switch
            accessibilityLabel={`Reminders for ${person.name}`}
            value={!remindOff}
            onValueChange={(on) => remindPerson.mutate(on)}
            trackColor={{ true: colors.accent, false: colors.sunken }}
            thumbColor={colors.raised}
          />
        </View>
      </Section>

      {person.notes ? (
        <Section title="Notes">
          <ThemedText>{person.notes}</ThemedText>
        </Section>
      ) : null}
    </Screen>
  );
}
