import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { FormSection } from '@/components/form/fields';
import { LinkRow } from '@/components/link-row';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { useFocusAfterOpen } from '@/components/use-focus-after-open';
import { usePlanQuery } from '@/features/plan/hooks/use-plan';
import { useCalendar } from '@/lib/calendar/preference';

import { buildSearchIndex, searchIndex, type Group } from './data/search-index';

const FIRST = 5;
/** The most drawn for one kind; more words narrow it down. */
const MOST = 100;

/** Finds anything in the app by the words in it. */
export function SearchEverythingScreen() {
  const cal = useCalendar();
  const [text, setText] = useState('');
  const [open, setOpen] = useState<Group | null>(null);
  const focusRef = useFocusAfterOpen();
  const query = useDeferredValue(text);
  const { data: index } = usePlanQuery(['search-index', cal], (db) => buildSearchIndex(db, cal));
  const groups = useMemo(() => searchIndex(index ?? [], query), [index, query]);

  return (
    <Screen>
      <TextField
        label="Search everything"
        value={text}
        onChangeText={(t) => {
          setText(t);
          setOpen(null);
        }}
        placeholder="Words, a name, a tag or an amount"
        ref={focusRef}
        returnKeyType="search"
        clearButtonMode="while-editing"
        autoCorrect={false}
      />
      {query.trim() !== '' && index && groups.length === 0 ? (
        <ThemedText tone="muted" className="text-center" accessibilityLiveRegion="polite">
          Nothing found.
        </ThemedText>
      ) : null}
      {groups.map(({ group, items }) => {
        const shown = items.slice(0, open === group ? MOST : FIRST);
        return (
          <FormSection key={group} title={`${group} (${items.length})`}>
            <Card padded={false} className="p-xs">
              {shown.map((e) => (
                <LinkRow
                  key={e.id}
                  title={e.title}
                  detail={e.detail}
                  onPress={() => router.push(e.href)}
                />
              ))}
            </Card>
            {items.length > shown.length && open !== group ? (
              <Button
                title={`Show all ${items.length}`}
                variant="ghost"
                accessibilityLabel={`Show all ${items.length} in ${group}`}
                onPress={() => setOpen(group)}
              />
            ) : null}
          </FormSection>
        );
      })}
    </Screen>
  );
}
