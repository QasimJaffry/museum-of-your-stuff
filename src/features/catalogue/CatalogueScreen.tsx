import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useDeferredValue, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import * as repo from '@/services/db/repo';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { cardRadius, Field, Screen, spacing, Text, useTheme } from '@/ui';

import { useDeps, useMuseumData } from '../museum';

const THUMB = 64;
/** The red ruled line of a library index card. Decorative, not a text colour. */
const INDEX_RED = '#B4473C';

/**
 * The card index. With nothing typed it lists the whole collection, newest
 * first; otherwise it searches labels, notes, materials, wings and numbers.
 */
export function CatalogueScreen() {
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
    <Screen title={s.heading}>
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
      {data?.objects.map((object) => (
        <Pressable
          key={object.id}
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/object/[id]', params: { id: object.id } })}
          style={({ pressed }) => [
            styles.card,
            { backgroundColor: colors.card },
            pressed && styles.pressed,
          ]}
        >
          <Image
            source={deps.images.uri(object.thumbPath)}
            style={styles.thumb}
            contentFit="cover"
            accessible={false}
          />
          <View style={styles.text}>
            {/* An index card: the heading sits on the red rule. */}
            <Text variant="title" color="paperInk" numberOfLines={1} style={styles.heading}>
              {object.label?.title ?? strings.label.awaitingCataloguing}
            </Text>
            <Text variant="mono" color="paperInkSoft" numberOfLines={1}>
              {s.entry(
                object.accessionNo,
                object.wingId
                  ? (data.wings.get(object.wingId) ?? strings.gallery.mainHall)
                  : strings.gallery.mainHall,
              )}
            </Text>
            {object.note ? (
              <Text variant="caption" color="paperInkSoft" numberOfLines={2}>
                {object.note}
              </Text>
            ) : null}
          </View>
          <View style={[styles.hole, { backgroundColor: colors.wall }]} />
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  count: { marginBottom: spacing.md },
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    paddingBottom: spacing.xl,
    marginBottom: spacing.md,
    borderRadius: cardRadius,
    boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.3)',
  },
  pressed: { opacity: 0.85 },
  thumb: { width: THUMB, height: THUMB, borderWidth: 3, borderColor: '#FFFDF6' },
  heading: {
    borderBottomWidth: 1.5,
    borderBottomColor: INDEX_RED,
    paddingBottom: 2,
    marginBottom: 4,
  },
  // The punched hole the drawer rod runs through.
  hole: {
    position: 'absolute',
    bottom: 6,
    left: '50%',
    marginLeft: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  text: { flex: 1, gap: 2, justifyContent: 'center' },
});
