import { router } from 'expo-router';
import { useCallback, useDeferredValue, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import * as repo from '@/services/db/repo';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { cardRadius, Field, Screen, spacing, Sticker, Text, useTheme } from '@/ui';

import { useDeps, useMuseumData } from '../museum';

const COLUMNS = 3;

/**
 * The catalogue: every sticker in the collection on a mint wall, three to a row. With
 * nothing typed it shows the whole collection, newest first; otherwise it searches labels,
 * notes, materials, wings and numbers.
 */
export function CatalogueScreen() {
  return (
    <Screen room="catalogue" title={strings.catalogue.heading}>
      <Drawer />
    </Screen>
  );
}

function Drawer() {
  const deps = useDeps();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query.trim());
  const load = useCallback(
    async (d: MuseumDeps) => ({
      objects: deferred ? await repo.searchObjects(d.db, deferred) : await repo.listObjects(d.db),
      wings: new Map((await repo.listWings(d.db)).map((wing) => [wing.id, wing.name])),
    }),
    [deferred],
  );
  const data = useMuseumData(load);
  const s = strings.catalogue;

  return (
    <>
      <Field
        label={s.field}
        hint={s.hint}
        placeholder={s.placeholder}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
      />
      {data && deferred ? (
        <Text
          variant="caption"
          color="inkSoft"
          accessibilityLiveRegion="polite"
          style={styles.count}
        >
          {data.objects.length === 0 ? s.none : s.found(data.objects.length)}
        </Text>
      ) : null}
      <View style={styles.grid}>
        {data?.objects.map((object) => {
          const title = object.label?.title ?? strings.label.awaitingCataloguing;
          const wing = object.wingId
            ? (data.wings.get(object.wingId) ?? strings.gallery.mainHall)
            : strings.gallery.mainHall;
          return (
            <Pressable
              key={object.id}
              accessibilityRole="link"
              accessibilityLabel={`${title}. ${s.entry(object.accessionNo, wing)}`}
              onPress={() => router.push({ pathname: '/object/[id]', params: { id: object.id } })}
              style={({ pressed }) => [
                styles.tile,
                { backgroundColor: colors.mat },
                pressed && styles.pressed,
              ]}
            >
              <Sticker
                sticker={deps.images.sticker(object.id)}
                source={deps.images.uri(object.thumbPath)}
                description={title}
                style={styles.sticker}
              />
              <Text variant="caption" numberOfLines={1} style={styles.name}>
                {title}
              </Text>
              {/* While searching, the note says why an object answered. */}
              {deferred && object.note ? (
                <Text variant="caption" color="inkSoft" numberOfLines={2} style={styles.name}>
                  {object.note}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  count: { marginBottom: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    // Three to a row, with the two gaps between them taken out.
    width: `${100 / COLUMNS - 3}%`,
    flexGrow: 1,
    maxWidth: `${100 / COLUMNS - 1}%`,
    padding: spacing.sm,
    paddingBottom: spacing.xs,
    borderRadius: cardRadius,
    alignItems: 'center',
  },
  pressed: { transform: [{ scale: 0.94 }] },
  sticker: { width: '100%', aspectRatio: 1 },
  name: { marginTop: spacing.xs, textAlign: 'center' },
});
