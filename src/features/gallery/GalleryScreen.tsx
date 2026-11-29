import { useNetworkState } from 'expo-network';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedRef,
  useAnimatedScrollHandler,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import * as repo from '@/services/db/repo';
import { dismissRequest, getMuseum, setBackupReminded, todaysRequest } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { processQueue } from '@/services/queue';
import { strings } from '@/strings';
import { Button, cardRadius, screenMargin, spacing, Text, useTheme } from '@/ui';
import { useReduceMotion } from '@/ui/useReduceMotion';

import { useDeps, useMuseumData } from '../museum';
import { loadObjectViews } from '../objectStatus';
import { shareCollection } from '../office/shareCollection';
import { WallBackdrop } from './WallBackdrop';
import { WallSlot } from './WallSlot';
import { layoutWall, roomAt, wallMetrics, wallWidth, type Room } from './wall';

/** An object acquired this recently swings into place on the wall. */
const NAV: { label: string; href: Href }[] = [
  { label: strings.gallery.nav.exhibitions, href: '/exhibitions' },
  { label: strings.gallery.nav.wings, href: '/wings' },
  { label: strings.gallery.nav.requests, href: '/requests' },
  { label: strings.gallery.nav.catalogue, href: '/catalogue' },
  { label: strings.gallery.nav.office, href: '/office' },
];

/** Every room in order, Main Hall first, each with its objects. */
async function load(d: MuseumDeps) {
  const objects = await loadObjectViews(d, await repo.listObjects(d.db));
  const wings = await repo.listWings(d.db);
  // Oldest first, so walking along the wall goes forward through the collection.
  const inRoom = (id: string | null) => objects.filter((o) => o.wingId === id).reverse();
  const rooms: Room[] = [
    { id: null, name: strings.gallery.mainHall, objects: inRoom(null) },
    ...wings.map((wing) => ({ id: wing.id, name: wing.name, objects: inRoom(wing.id) })),
  ];
  return { museum: await getMuseum(d), rooms, request: await todaysRequest(d) };
}

/**
 * The Gallery is one long wall. The visitor walks along it sideways; each
 * room follows the last through a doorway.
 */
export function GalleryScreen() {
  const deps = useDeps();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const online = useNetworkState().isInternetReachable !== false;
  const data = useMuseumData(load);
  const scrollX = useSharedValue(0);
  const [room, setRoom] = useState(0);
  // Set by Cataloguing's "Hang it in the Gallery": cataloguing can take a minute, so time since acquisition cannot say what is new.
  const { hung } = useLocalSearchParams<{ hung?: string }>();

  const [headerHeight, setHeaderHeight] = useState(0);
  const metrics = useMemo(
    () => wallMetrics(height, insets.top, insets.bottom, headerHeight),
    [height, insets.top, insets.bottom, headerHeight],
  );
  const slots = useMemo(() => (data ? layoutWall(data.rooms, metrics) : []), [data, metrics]);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
      const current = roomAt(slots, event.contentOffset.x, width);
      if (current !== room) scheduleOnRN(setRoom, current);
    },
  });

  // Arriving from a fresh acquisition, walk straight to it so the visitor sees it hung.
  const wall = useAnimatedRef<Animated.ScrollView>();
  const walked = useRef(false);
  useEffect(() => {
    // Wait for the header to be measured: it sets the frame sizes, and so every slot's x.
    if (walked.current || slots.length === 0 || headerHeight === 0) return;
    walked.current = true;
    const fresh = slots.find((slot) => slot.kind === 'object' && slot.object.id === hung);
    if (fresh) {
      const x = Math.max(0, fresh.x + fresh.width / 2 - width / 2);
      wall.current?.scrollTo({ x, animated: false });
    }
  }, [slots, hung, width, wall, headerHeight]);

  // Catalogue whatever is waiting from earlier visits.
  useEffect(() => void processQueue(deps), [deps]);

  if (!data) return null;
  const { museum, rooms, request } = data;
  const here = rooms[room] ?? rooms[0];
  const showRequest = !request.fulfilled && !request.dismissed;

  const acquire = (forRequest: boolean) =>
    router.push({
      pathname: '/acquire',
      params: {
        ...(forRequest ? { forRequest: '1' } : {}),
        ...(here?.id ? { wingId: here.id } : {}),
      },
    });

  return (
    <View style={[styles.screen, { backgroundColor: colors.wall }]}>
      <WallBackdrop key={`${width}x${height}`} width={width} height={height} metrics={metrics} />

      <Animated.ScrollView
        ref={wall}
        horizontal
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        decelerationRate="fast"
        style={StyleSheet.absoluteFill}
        contentContainerStyle={{ width: Math.max(wallWidth(slots), width), height }}
      >
        {/* shortcut: every slot is mounted; virtualise when a collection runs to hundreds of objects. */}
        {slots.map((slot) => (
          <WallSlot
            key={slot.key}
            slot={slot}
            metrics={metrics}
            scrollX={scrollX}
            screenWidth={width}
            online={online}
            fresh={slot.kind === 'object' && slot.object.id === hung}
            reduceMotion={reduceMotion}
          />
        ))}
      </Animated.ScrollView>

      <View
        style={[styles.header, { top: insets.top }]}
        pointerEvents="box-none"
        onLayout={(event) => setHeaderHeight(Math.round(event.nativeEvent.layout.height))}
      >
        <View style={styles.nav}>
          {NAV.map((item) => (
            <Pressable
              key={item.label}
              onPress={() => router.push(item.href)}
              accessibilityRole="link"
              style={styles.navLink}
            >
              <Text color="rope">{item.label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.titleRow} pointerEvents="box-none">
          <View style={styles.title}>
            <Text variant="display" accessibilityRole="header" accessibilityLiveRegion="polite">
              {here?.name}
            </Text>
            <Text variant="caption" color="inkSoft">
              {museum.name}
            </Text>
          </View>

          {museum.expansionPending ? (
            <View style={[styles.notice, { backgroundColor: colors.card }]}>
              <View style={[styles.pin, { backgroundColor: colors.rope }]} />
              <Text variant="caption" color="paperInk">
                {strings.gallery.expanded}
              </Text>
              <Button
                kind="paper"
                label={strings.gallery.expandedAction}
                onPress={() => router.push('/wings')}
              />
            </View>
          ) : museum.backupDue ? (
            <View style={[styles.notice, { backgroundColor: colors.card }]}>
              <View style={[styles.pin, { backgroundColor: colors.rope }]} />
              <Text variant="caption" color="paperInk">
                {strings.gallery.backup}
              </Text>
              <View style={styles.noticeActions}>
                <Button
                  kind="paper"
                  label={strings.gallery.backupAction}
                  onPress={() =>
                    shareCollection(deps).catch(() => Alert.alert(strings.office.exportFailed))
                  }
                />
                <Button
                  kind="paper"
                  label={strings.gallery.backupLater}
                  onPress={() => void setBackupReminded(deps)}
                />
              </View>
            </View>
          ) : showRequest ? (
            <View style={[styles.notice, { backgroundColor: colors.card }]}>
              <View style={[styles.pin, { backgroundColor: colors.rope }]} />
              <Text variant="caption" color="paperInk">
                {request.text}
              </Text>
              <View style={styles.noticeActions}>
                <Button
                  kind="paper"
                  label={strings.vocabulary.acquire}
                  onPress={() => acquire(true)}
                />
                <Button
                  kind="paper"
                  label={strings.gallery.requestDismiss}
                  onPress={() => void dismissRequest(deps)}
                />
              </View>
            </View>
          ) : null}
        </View>
      </View>

      <View style={[styles.acquire, { bottom: insets.bottom + spacing.xl }]}>
        <Button label={strings.vocabulary.acquire} onPress={() => acquire(false)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    position: 'absolute',
    left: screenMargin - spacing.md,
    right: screenMargin - spacing.md,
  },
  nav: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
  },
  // No side padding: five links must share one line at the default text size.
  navLink: { minHeight: 48, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  noticeActions: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -spacing.sm },
  titleRow: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  title: { flex: 1, gap: 2 },
  notice: {
    width: 176,
    padding: spacing.md,
    paddingBottom: spacing.xs,
    borderRadius: cardRadius,
    transform: [{ rotate: '2deg' }],
    boxShadow: '0px 6px 10px rgba(0, 0, 0, 0.35)',
  },
  pin: {
    position: 'absolute',
    top: -5,
    alignSelf: 'center',
    width: 10,
    minHeight: 10,
    borderRadius: 5,
  },
  acquire: { position: 'absolute', left: screenMargin, right: screenMargin },
});
