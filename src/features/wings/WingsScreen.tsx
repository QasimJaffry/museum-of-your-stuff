import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import * as repo from '@/services/db/repo';
import {
  acknowledgeExpansion,
  addWing,
  getMuseum,
  removeWing,
  renameWing,
  reorderWings,
} from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { Button, cardRadius, Field, Screen, spacing, Text, useConfirm, useTheme } from '@/ui';

import { useDeps, useMuseumData } from '../museum';

const load = async (d: MuseumDeps) => {
  const museum = await getMuseum(d);
  // Visiting the wings is the announcement.
  if (museum.expansionPending) await acknowledgeExpansion(d);
  return {
    museum,
    wings: await repo.listWings(d.db),
    mainHall: await repo.mainHallCount(d.db),
  };
};

/**
 * Wings: rename, reorder, close. Reordering uses Move up and Move down
 * rather than dragging, so it works the same with TalkBack.
 */
export function WingsScreen() {
  const deps = useDeps();
  const confirm = useConfirm();
  const { colors } = useTheme();
  const data = useMuseumData(load);
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const s = strings.wings;
  if (!data) return null;
  const { museum, wings, mainHall } = data;
  const ids = wings.map((wing) => wing.id);

  const move = (index: number, by: -1 | 1) => {
    const next = [...ids];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(index + by, 0, moved);
    void reorderWings(deps, next);
  };

  const confirmRemove = async (id: string, name: string) => {
    const remove = await confirm({
      title: name,
      body: s.removeBody,
      action: s.remove,
      cancel: strings.office.cancel,
      destructive: true,
    });
    if (remove) await removeWing(deps, id);
  };

  // Rooms are outlined on the wall, not paper, so their brass buttons keep their contrast.
  const card = [styles.card, { borderColor: colors.hairline }];

  return (
    <Screen title={s.heading}>
      <View style={card}>
        <Text variant="maker">{strings.gallery.mainHall}</Text>
        <Text variant="caption" color="inkSoft">
          {s.objects(mainHall)}
        </Text>
      </View>

      {wings.map((wing, index) => (
        <View key={wing.id} style={card}>
          {renaming?.id === wing.id ? (
            <>
              <Field
                label={s.rename}
                value={renaming.name}
                onChangeText={(name) => setRenaming({ id: wing.id, name })}
                autoFocus
              />
              <Button
                kind="text"
                label={s.save}
                onPress={() => {
                  void renameWing(deps, wing.id, renaming.name);
                  setRenaming(null);
                }}
              />
            </>
          ) : (
            <>
              <Text variant="maker">{wing.name}</Text>
              <Text variant="caption" color="inkSoft">
                {s.objects(wing.objectCount)}
              </Text>
              <View style={styles.row}>
                <Button
                  kind="text"
                  label={s.rename}
                  onPress={() => setRenaming({ id: wing.id, name: wing.name })}
                />
                {index > 0 ? (
                  <Button kind="text" label={s.moveUp} onPress={() => move(index, -1)} />
                ) : null}
                {index < wings.length - 1 ? (
                  <Button kind="text" label={s.moveDown} onPress={() => move(index, 1)} />
                ) : null}
                <Button
                  kind="text"
                  label={s.remove}
                  onPress={() => confirmRemove(wing.id, wing.name)}
                />
              </View>
            </>
          )}
        </View>
      ))}

      {museum.wingsUnlocked ? (
        <View style={styles.add}>
          <Field
            label={s.newName}
            placeholder={s.newNamePlaceholder}
            value={newName}
            onChangeText={setNewName}
          />
          <Button
            label={s.add}
            disabled={!newName.trim()}
            onPress={() => void addWing(deps, newName).then(() => setNewName(''))}
          />
        </View>
      ) : (
        <Text color="inkSoft" style={styles.add}>
          {s.locked}
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    marginBottom: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: cardRadius,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm },
  add: { marginTop: spacing.xl },
});
