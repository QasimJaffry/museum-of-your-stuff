import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import * as repo from '@/services/db/repo';
import type { HungObject } from '@/services/db/types';
import { getMuseum, removeExhibition, updateExhibition } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import {
  Button,
  cardRadius,
  Field,
  LabelCard,
  Screen,
  spacing,
  Sticker,
  Text,
  useConfirm,
  useTheme,
} from '@/ui';

import { useDeps, useMuseumData } from '../museum';

export function ExhibitionScreen() {
  const deps = useDeps();
  const confirm = useConfirm();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const load = useCallback(
    async (d: MuseumDeps) => {
      const exhibition = await repo.getExhibition(d.db, id);
      if (!exhibition) return null;
      const objects: HungObject[] = [];
      for (const objectId of exhibition.objectIds) {
        const object = await repo.getHungObject(d.db, objectId);
        if (object) objects.push(object);
      }
      return { exhibition, objects, museum: await getMuseum(d) };
    },
    [id],
  );
  const data = useMuseumData(load);
  const wall = useRef<HostInstance>(null);
  const [editing, setEditing] = useState<{ title: string; intro: string } | null>(null);
  const s = strings.exhibitions;

  if (data === undefined) return null;
  if (data === null) {
    return (
      <Screen>
        <Text>{strings.object.notFound}</Text>
      </Screen>
    );
  }
  const { exhibition, objects, museum } = data;

  // The whole exhibition, captured as one tall image at 1080 wide.
  const exportImage = async () => {
    const uri = await captureRef(wall, { format: 'png', width: 1080, result: 'tmpfile' });
    await Sharing.shareAsync(uri, { mimeType: 'image/png' });
  };

  const confirmRemove = async () => {
    const remove = await confirm({
      title: exhibition.title,
      body: s.removeBody,
      action: s.remove,
      cancel: strings.office.cancel,
      destructive: true,
    });
    if (remove) await removeExhibition(deps, exhibition.id).then(() => router.back());
  };

  if (editing) {
    return (
      <Screen room="catalogue" title={s.edit}>
        <Field
          label={s.titleField}
          value={editing.title}
          onChangeText={(title) => setEditing({ ...editing, title })}
        />
        <Field
          label={s.introField}
          value={editing.intro}
          onChangeText={(intro) => setEditing({ ...editing, intro })}
          multiline
        />
        <Button
          label={s.save}
          disabled={!editing.title.trim() || !editing.intro.trim()}
          onPress={() =>
            void updateExhibition(deps, exhibition.id, editing.title, editing.intro).then(() =>
              setEditing(null),
            )
          }
        />
      </Screen>
    );
  }

  return (
    <Screen room="catalogue">
      <View ref={wall} collapsable={false} style={[styles.wall, { backgroundColor: colors.wall }]}>
        {/* The introduction panel, pasted up at the gallery's entrance. */}
        <View style={[styles.panel, { backgroundColor: colors.card }]}>
          <Text variant="display" color="paperInk" accessibilityRole="header">
            {exhibition.title}
          </Text>
          <Text variant="wallText" color="paperInk" style={styles.intro}>
            {exhibition.introText}
          </Text>
        </View>
        {objects.map((object, index) =>
          object.label ? (
            <View key={object.id} style={styles.hanging}>
              <Sticker
                sticker={deps.images.sticker(object.id)}
                source={deps.images.uri(object.imagePath)}
                description={object.label.title}
                // Hung a little crooked, alternately, as on the Gallery wall.
                style={[styles.frame, { transform: [{ rotate: index % 2 ? '4deg' : '-4deg' }] }]}
              />
              <LabelCard label={object.label} revised={object.label.revised} style={styles.label} />
            </View>
          ) : null,
        )}
        {museum.patron ? null : (
          <Text variant="caption" color="inkSoft" style={styles.footer}>
            {strings.loan.from(museum.name)}
          </Text>
        )}
      </View>

      <View style={styles.actions}>
        <Button label={s.exportImage} onPress={() => void exportImage()} />
        <Button
          kind="text"
          label={s.edit}
          onPress={() => setEditing({ title: exhibition.title, intro: exhibition.introText })}
        />
        <Button kind="text" label={s.remove} onPress={confirmRemove} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wall: { paddingVertical: spacing.md },
  panel: {
    padding: spacing.xl,
    borderRadius: cardRadius,
    transform: [{ rotate: '-1deg' }],
  },
  intro: { marginTop: spacing.md },
  hanging: { marginTop: spacing.xxl },
  frame: { alignSelf: 'center', width: '84%', maxWidth: 420, aspectRatio: 1 },
  label: { marginTop: spacing.xl, marginRight: spacing.xxl },
  footer: { marginTop: spacing.xxl, textAlign: 'center' },
  actions: { marginTop: spacing.xl, gap: spacing.sm },
});
