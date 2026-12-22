import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { useTheme } from '@/theme';

import { Icon, type IconName } from './icon';
import { TextField } from './text-field';
import { ThemedText } from './themed-text';

export type ChecklistItem = { id: string; title: string; done: 0 | 1 };

type ChecklistProps = {
  items: readonly ChecklistItem[];
  /** Validates a title: the cleaned title, or an error message. */
  check: (title: string) => { ok: true; title: string } | { ok: false; error: string };
  onAdd: (title: string) => void;
  onToggle: (id: string, done: boolean) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onRemove: (id: string) => void;
  onRename: (id: string, title: string) => void;
  placeholder: string;
};

/**
 * A checklist of steps: tick, rename, reorder, delete, and add new ones.
 * Used for a task's steps and a goal's milestones.
 */
export function Checklist({
  items,
  check,
  onAdd,
  onToggle,
  onMove,
  onRemove,
  onRename,
  placeholder,
}: ChecklistProps) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [editing, setEditing] = useState<{ id: string; title: string; error?: string } | null>(
    null,
  );

  const saveRename = () => {
    if (!editing) return;
    const result = check(editing.title);
    if (!result.ok) return setEditing({ ...editing, error: result.error });
    onRename(editing.id, result.title);
    setEditing(null);
  };

  const submit = () => {
    const result = check(draft);
    if (!result.ok) return setError(result.error);
    setError(undefined);
    setDraft('');
    onAdd(result.title);
  };

  return (
    <View className="gap-sm">
      {items.map((s, index) =>
        editing?.id === s.id ? (
          <TextField
            key={s.id}
            label="Rename step"
            value={editing.title}
            onChangeText={(title) => setEditing({ id: s.id, title })}
            error={editing.error}
            autoFocus
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={saveRename}
            onBlur={saveRename}
          />
        ) : (
          <View key={s.id} className="min-h-[48px] flex-row items-center gap-xs">
            <Pressable
              onPress={() => onToggle(s.id, s.done === 0)}
              accessibilityRole="checkbox"
              accessibilityLabel={s.title}
              accessibilityState={{ checked: s.done === 1 }}
              className="min-h-[44px] flex-1 flex-row items-center gap-md"
            >
              <View
                className={`h-[22px] w-[22px] items-center justify-center rounded-sm border-2 ${
                  s.done ? 'border-accent bg-accent' : 'border-border-strong'
                }`}
              >
                {s.done ? <Icon name="check" size={12} color={colors['on-accent']} /> : null}
              </View>
              <ThemedText
                tone={s.done ? 'muted' : 'default'}
                className={`flex-1 ${s.done ? 'line-through' : ''}`}
              >
                {s.title}
              </ThemedText>
            </Pressable>
            <SmallButton
              icon="pencil"
              label={`Rename ${s.title}`}
              onPress={() => setEditing({ id: s.id, title: s.title })}
            />
            <SmallButton
              icon="chevronUp"
              label={`Move ${s.title} up`}
              disabled={index === 0}
              onPress={() => onMove(s.id, -1)}
            />
            <SmallButton
              icon="chevronDown"
              label={`Move ${s.title} down`}
              disabled={index === items.length - 1}
              onPress={() => onMove(s.id, 1)}
            />
            <SmallButton
              icon="trash"
              label={`Delete ${s.title}`}
              onPress={() =>
                Alert.alert('Delete this step?', s.title, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => onRemove(s.id) },
                ])
              }
            />
          </View>
        ),
      )}
      <TextField
        label="Add a step"
        value={draft}
        onChangeText={setDraft}
        error={error}
        placeholder={placeholder}
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={submit}
      />
    </View>
  );
}

function SmallButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      className={`h-[44px] w-[36px] items-center justify-center ${disabled ? 'opacity-30' : ''}`}
      hitSlop={{ top: 0, bottom: 0, left: 4, right: 4 }}
    >
      <Icon name={icon} size={16} color={colors['ink-muted']} />
    </Pressable>
  );
}
