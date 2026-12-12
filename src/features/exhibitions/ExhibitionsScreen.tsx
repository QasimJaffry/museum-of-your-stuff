import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { weeklyShow } from '@/core/exhibition';
import { EXHIBITION_MIN_OBJECTS } from '@/core/limits';
import * as repo from '@/services/db/repo';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { feel, Button, cardRadius, palettes, rooms, Screen, spacing, Text, useTheme } from '@/ui';

import { art } from '../art';
import { useMuseumData } from '../museum';
import { RoomHeader } from '../onboarding/pieces';

const load = async (d: MuseumDeps) => {
  const exhibitions = await repo.listExhibitions(d.db);
  const objects = await repo.listObjects(d.db);
  return {
    exhibitions,
    labelled: objects.filter((object) => object.label).length,
    thisWeek: weeklyShow(
      objects.map((o) => ({ id: o.id, acquiredAt: o.acquiredAt, labelled: Boolean(o.label) })),
      exhibitions,
      d.clock.now(),
    ),
  };
};

export function ExhibitionsScreen() {
  const { colors } = useTheme();
  const data = useMuseumData(load);
  const s = strings.exhibitions;
  if (!data) return null;
  const canMount = data.labelled >= EXHIBITION_MIN_OBJECTS;

  return (
    <Screen room="catalogue">
      <RoomHeader title={s.heading} sticker={art.teapot} />
      {/* The week's acquisitions, offered as a show already chosen. */}
      {data.thisWeek ? (
        <View style={[styles.week, { backgroundColor: rooms.poster.wall }]}>
          <Text variant="display" style={{ color: rooms.poster.ink }}>
            {s.thisWeek}
          </Text>
          <Text style={{ color: rooms.poster.ink }}>{s.thisWeekBody(data.thisWeek.length)}</Text>
          <Button
            kind="paper"
            label={s.thisWeekMount}
            onPress={() =>
              router.push({
                pathname: '/exhibitions/new',
                params: { ids: data.thisWeek?.join(',') ?? '' },
              })
            }
          />
        </View>
      ) : null}
      {data.exhibitions.length === 0 ? (
        <Text color="inkSoft" style={styles.empty}>
          {s.empty}
        </Text>
      ) : (
        data.exhibitions.map((exhibition, index) => (
          // A show poster: a bar of yellow, the title large, the count beneath.
          <Pressable
            key={exhibition.id}
            accessibilityRole="button"
            accessibilityLabel={`${exhibition.title}. ${strings.wings.objects(exhibition.objectIds.length)}`}
            onPress={() => {
              void feel.tick();
              router.push({ pathname: '/exhibitions/[id]', params: { id: exhibition.id } });
            }}
            style={({ pressed }) => [
              styles.poster,
              {
                backgroundColor: colors.card,
                transform: [{ rotate: index % 2 ? '1deg' : '-1deg' }],
              },
              pressed && styles.sunk,
            ]}
          >
            <View style={[styles.bar, { backgroundColor: palettes.day.rope }]} />
            <Text variant="display" color="paperInk">
              {exhibition.title}
            </Text>
            <Text variant="mono" color="paperInkSoft">
              {strings.wings.objects(exhibition.objectIds.length)}
            </Text>
          </Pressable>
        ))
      )}
      <View style={styles.new}>
        {/* Short of objects, the way forward is to acquire them, not a greyed-out button. */}
        {canMount ? (
          <Button label={s.new} onPress={() => router.push('/exhibitions/new')} />
        ) : (
          <>
            <Text color="ink" style={styles.note}>
              {s.toGo(EXHIBITION_MIN_OBJECTS - data.labelled)}
            </Text>
            <Button label={strings.vocabulary.acquire} onPress={() => router.push('/acquire')} />
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { marginBottom: spacing.lg },
  week: {
    padding: spacing.xl,
    borderRadius: cardRadius,
    marginBottom: spacing.xl,
    gap: spacing.md,
    transform: [{ rotate: '1deg' }],
  },
  poster: {
    padding: spacing.xl,
    borderRadius: cardRadius,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  bar: { height: 10, width: 64, borderRadius: 5, marginBottom: spacing.sm },
  sunk: { opacity: 0.85 },
  new: { marginTop: spacing.lg },
  note: { marginBottom: spacing.md },
});
