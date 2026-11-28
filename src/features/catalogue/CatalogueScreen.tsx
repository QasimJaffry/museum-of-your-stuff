import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useDeferredValue, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import * as repo from '@/services/db/repo';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { cardRadius, Field, Screen, spacing, Text, useTheme } from '@/ui';

import { useDeps, useMuseumData } from '../museum';

const THUMB = 56;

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
            <Text variant="title" color="paperInk" numberOfLines={1}>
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
    marginBottom: spacing.sm,
    borderRadius: cardRadius,
    boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.3)',
  },
  pressed: { opacity: 0.85 },
  thumb: { width: THUMB, height: THUMB },
  text: { flex: 1, gap: 2, justifyContent: 'center' },
});
