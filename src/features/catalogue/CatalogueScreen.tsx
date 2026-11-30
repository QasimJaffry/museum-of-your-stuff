import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useDeferredValue, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import * as repo from '@/services/db/repo';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { cardRadius, Field, Screen, spacing, Text, useTheme } from '@/ui';
import { useReduceMotion } from '@/ui/useReduceMotion';

import { useDeps, useMuseumData } from '../museum';

const THUMB = 64;
/** How far a card tips back as it leaves the top of the drawer. */
const TIP_DEGREES = 62;

/**
 * One card in the drawer. As it passes the top of the screen it tips back on
 * its foot, the way index cards bow when you thumb through a drawer.
 */
function DrawerCard({ scrollY, children }: { scrollY: SharedValue<number>; children: ReactNode }) {
  const reduceMotion = useReduceMotion();
  const top = useSharedValue(0);
  const height = useSharedValue(1);
  const tip = useAnimatedStyle(() => {
    if (reduceMotion) return {};
    const passed = Math.min(1, Math.max(0, (scrollY.value - top.value) / height.value));
    return {
      opacity: 1 - passed * 0.7,
      transform: [
        { perspective: 700 },
        { rotateX: `${passed * TIP_DEGREES}deg` },
        { scale: 1 - passed * 0.06 },
      ],
    };
  });
  return (
    <Animated.View
      onLayout={(event) => {
        top.value = event.nativeEvent.layout.y;
        height.value = Math.max(1, event.nativeEvent.layout.height);
      }}
      style={[styles.foot, tip]}
    >
      {children}
    </Animated.View>
  );
}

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
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  return (
    <Screen title={s.heading} onScroll={onScroll}>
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
        <DrawerCard key={object.id} scrollY={scrollY}>
          <Pressable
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
              <Text
                variant="title"
                color="paperInk"
                numberOfLines={1}
                style={[styles.heading, { borderBottomColor: colors.stamp }]}
              >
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
        </DrawerCard>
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
  // A pressed card is drawn up out of the drawer.
  pressed: { transform: [{ translateY: -4 }], boxShadow: '0px 6px 8px rgba(0, 0, 0, 0.35)' },
  foot: { transformOrigin: 'bottom' },
  thumb: { width: THUMB, height: THUMB, borderWidth: 3, borderColor: '#FFFDF6' },
  heading: {
    borderBottomWidth: 1.5,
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
