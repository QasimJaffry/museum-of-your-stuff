import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { wordCount } from '@/core/label/checks';
import { SIZES, type Label } from '@/core/label/schema';
import * as repo from '@/services/db/repo';
import { restoreLabel, reviseLabel } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { Button, Choice, Field, Screen, spacing, Text } from '@/ui';

import { useDeps, useMuseumData } from '../museum';

/** The Director edits the displayed label. The curator's text is kept and can be restored. */
export function EditScreen() {
  const deps = useDeps();
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback(
    async (d: MuseumDeps) => (await repo.getHungObject(d.db, id))?.label ?? null,
    [id],
  );
  const stored = useMuseumData(load);
  const [draft, setDraft] = useState<Label | null>(null);
  const { fields } = strings.label;

  // Until the Director types, the form shows the stored label.
  const current: Label | null =
    draft ??
    (stored
      ? {
          voice: stored.voice,
          maker: stored.maker,
          title: stored.title,
          dateText: stored.dateText,
          medium: stored.medium,
          size: stored.size,
          credit: stored.credit,
          wallText: stored.wallText,
        }
      : null);

  if (!stored || !current) return null;
  const set = (key: keyof Label) => (value: string) => setDraft({ ...current, [key]: value });
  const complete = Object.values(current).every((value) => value.trim().length > 0);

  return (
    <Screen title={strings.edit.heading}>
      <Field label={fields.maker} value={current.maker} onChangeText={set('maker')} />
      <Field label={fields.title} value={current.title} onChangeText={set('title')} />
      <Field label={fields.date} value={current.dateText} onChangeText={set('dateText')} />
      <Field label={fields.medium} value={current.medium} onChangeText={set('medium')} />
      <Text variant="caption" color="inkSoft" style={styles.caption}>
        {fields.size}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={fields.size}>
        {SIZES.map((size) => (
          <Choice
            key={size}
            title={size}
            selected={current.size === size}
            onPress={() => setDraft({ ...current, size })}
          />
        ))}
      </View>
      <Field label={fields.credit} value={current.credit} onChangeText={set('credit')} />
      <Field
        label={fields.wallText}
        value={current.wallText}
        onChangeText={set('wallText')}
        multiline
        hint={strings.edit.words(wordCount(current.wallText))}
      />
      <View style={styles.actions}>
        <Button
          label={strings.edit.save}
          disabled={!complete}
          onPress={() => void reviseLabel(deps, stored.id, current).then(() => router.back())}
        />
        {stored.revised ? (
          <Button
            kind="text"
            label={strings.edit.restore}
            onPress={() => void restoreLabel(deps, stored.id).then(() => router.back())}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  caption: { marginBottom: spacing.xs },
  actions: { marginTop: spacing.md, gap: spacing.sm },
});
