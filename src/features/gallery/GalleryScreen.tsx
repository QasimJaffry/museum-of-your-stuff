import { Canvas, LinearGradient, Path, Rect, vec } from '@shopify/react-native-skia';
import { useNetworkState } from 'expo-network';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { css } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import * as repo from '@/services/db/repo';
import {
  deaccession,
  dismissRequest,
  getMuseum,
  setBackupReminded,
  todaysRequest,
  tryAgain,
} from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { processQueue } from '@/services/queue';
import { makeStickers } from '@/services/stickers';
import { strings } from '@/strings';
import {
  feel,
  Button,
  cardRadius,
  Icon,
  minTouchTarget,
  noticeOf,
  pillRadius,
  screenMargin,
  spacing,
  Sticker,
  Text,
  useConfirm,
  useTheme,
  type IconName,
} from '@/ui';
import { useReduceMotion } from '@/ui/useReduceMotion';

import { requestDateKey } from '@/core/requests';

import { useDeps, useMuseumData } from '../museum';
import { loadObjectViews, statusMessage, type ObjectView } from '../objectStatus';
import { shareCollection } from '../office/shareCollection';
import { layoutCollage, type Placed } from './collage';

interface Room {
  id: string | null;
  name: string;
  objects: ObjectView[];
}

/** Every room in order, Main Hall first, each with its objects. */
async function load(d: MuseumDeps) {
  const objects = await loadObjectViews(d, await repo.listObjects(d.db));
  const wings = await repo.listWings(d.db);
  // Oldest first, so the wall reads down through the collection as it grew.
  const inRoom = (id: string | null) => objects.filter((o) => o.wingId === id).reverse();
  const rooms: Room[] = [
    { id: null, name: strings.gallery.mainHall, objects: inRoom(null) },
    ...wings.map((wing) => ({ id: wing.id, name: wing.name, objects: inRoom(wing.id) })),
  ];
  return { museum: await getMuseum(d), rooms, request: await todaysRequest(d) };
}

/** One object on the wall: its sticker, its stop number, and the red dot if it just arrived. */
function WallSticker({
  placed,
  fresh,
  online,
  reduceMotion,
}: {
  placed: Placed<ObjectView>;
  fresh: boolean;
  online: boolean;
  reduceMotion: boolean;
}) {
  const deps = useDeps();
  const { colors } = useTheme();
  const { item: object, x, y, size, rotate } = placed;
  const { label } = object;
  const slapping = fresh && !reduceMotion;

  const number = label ? label.credit.slice(label.credit.lastIndexOf(', ') + 2) : '';
  const status = statusMessage(object, online);
  return (
    <Animated.View
      style={[styles.placed, { left: x, top: y, width: size }, slapping && motion.slap]}
      // Felt the moment it meets the wall, not when it starts to fall.
      onCSSAnimationEnd={feel.thud}
    >
      <Pressable
        onPress={() => router.push({ pathname: '/object/[id]', params: { id: object.id } })}
        accessibilityRole="button"
        accessibilityLabel={
          label
            ? (fresh ? `${strings.gallery.newAcquisition} ` : '') +
              strings.gallery.wallLabel(
                object.stopNo,
                label.title,
                label.dateText,
                label.medium,
                number,
              )
            : (status ?? '')
        }
        style={({ pressed }) => [
          { transform: [{ rotate: `${rotate}deg` }, { scale: pressed ? 0.94 : 1 }] },
        ]}
      >
        <Sticker
          sticker={object.stickerUri}
          source={deps.images.uri(object.thumbPath)}
          description={label?.title}
          style={styles.square}
        />
        <View style={[styles.tag, { backgroundColor: colors.card }]}>
          <Text variant="maker" color="paperInk">
            {object.stopNo}
          </Text>
        </View>
        {fresh ? (
          <View style={[styles.dot, { backgroundColor: colors.stamp, borderColor: colors.card }]} />
        ) : null}
      </Pressable>
      {status ? (
        <View style={[styles.status, { backgroundColor: colors.card }]}>
          <Text variant="caption" color="paperInk" numberOfLines={3}>
            {status}
          </Text>
          {object.status === 'failed' ? (
            <Button
              kind="paper"
              label={strings.cataloguing.tryAgain}
              onPress={() => void tryAgain(deps, object.id).then(() => processQueue(deps))}
            />
          ) : null}
          {status === strings.label.retrying ? (
            <Button
              kind="paper"
              label={strings.cataloguing.tryNow}
              onPress={() => void tryAgain(deps, object.id).then(() => processQueue(deps))}
            />
          ) : null}
          {object.status === 'refused' ? (
            <Button
              kind="paper"
              label={strings.vocabulary.deaccession}
              onPress={() => void deaccession(deps, object.id)}
            />
          ) : null}
        </View>
      ) : null}
    </Animated.View>
  );
}

/** A scalloped disc, the shape Android gives its most important button. */
function cookie(size: number, bumps = 9): string {
  const c = size / 2;
  const points = Array.from({ length: 180 }, (_, i) => {
    const a = (i / 180) * Math.PI * 2;
    const r = c * (0.9 + 0.08 * Math.cos(bumps * a));
    return `${(c + r * Math.cos(a)).toFixed(2)} ${(c + r * Math.sin(a)).toFixed(2)}`;
  });
  return `M${points.join('L')}Z`;
}
const FAB = 76;
const FAB_PATH = cookie(FAB);

function Door({ icon, label, href }: { icon: IconName; label: string; href: Href }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        void feel.tick();
        router.push(href);
      }}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.door, pressed && styles.pressed]}
    >
      <Icon name={icon} color={colors.card} />
      <Text variant="caption" style={[styles.doorWord, { color: colors.card }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const FADE = 220;

/** The wall's own colour rising behind the toolbar, so stickers dissolve under it instead of being cut. */
function WallFade({ width }: { width: number }) {
  const { colors } = useTheme();
  return (
    <Canvas style={[styles.fade, { width }]} pointerEvents="none">
      <Rect x={0} y={0} width={width} height={FADE}>
        <LinearGradient
          start={vec(0, 0)}
          end={vec(0, FADE)}
          colors={[`${colors.wall}00`, `${colors.wall}E6`, colors.wall]}
          positions={[0, 0.55, 1]}
        />
      </Rect>
    </Canvas>
  );
}

/** The dark toolbar floating over the wall: four doors, and Acquire in the middle, raised. */
function Toolbar({ bottom, onAcquire }: { bottom: number; onAcquire: () => void }) {
  const { colors } = useTheme();
  const nav = strings.gallery.nav;
  return (
    <View style={[styles.toolbar, { bottom, backgroundColor: colors.floor }]}>
      <Door icon="catalogue" label={nav.catalogue} href="/catalogue" />
      <Door icon="curators" label={nav.curators} href="/curators" />
      <Pressable
        onPressIn={() => void feel.push()}
        onPress={onAcquire}
        accessibilityRole="button"
        accessibilityLabel={strings.vocabulary.acquire}
        style={({ pressed }) => [styles.fab, pressed && styles.fabDown]}
      >
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path path={FAB_PATH} color={colors.rope} />
        </Canvas>
        <Icon name="camera" color={colors.onRope} size={30} />
      </Pressable>
      <Door icon="exhibitions" label={nav.shows} href="/exhibitions" />
      <Door icon="office" label={nav.office} href="/office" />
    </View>
  );
}

function RoundButton({ icon, label, href }: { icon: IconName; label: string; href: Href }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.round,
        { backgroundColor: colors.mat },
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} color={colors.ink} size={22} />
    </Pressable>
  );
}

/**
 * The Main Hall: every object cut out and stuck to a cobalt wall. Rooms are chips across
 * the top; the doors to the rest of the museum float at the foot.
 */
export function GalleryScreen() {
  const deps = useDeps();
  const confirm = useConfirm();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const online = useNetworkState().isInternetReachable !== false;
  const data = useMuseumData(load);
  const [chosenRoom, setRoomIndex] = useState<number | null>(null);
  // Set by Cataloguing's "Hang it in the Gallery": cataloguing can take a minute, so time since acquisition cannot say what is new.
  const { hung } = useLocalSearchParams<{ hung?: string }>();

  // Catalogue whatever is waiting from earlier visits, and cut out whatever has no sticker yet.
  useEffect(() => {
    void processQueue(deps);
    void makeStickers(deps);
  }, [deps]);

  const rooms = data?.rooms;
  // Arriving from a fresh acquisition, open the room it went into until the visitor picks another.
  const freshRoom =
    hung && rooms ? rooms.findIndex((r) => r.objects.some((o) => o.id === hung)) : -1;
  const roomIndex = chosenRoom ?? Math.max(freshRoom, 0);

  const here = rooms?.[roomIndex] ?? rooms?.[0];
  const wallWidth = width - screenMargin * 2;
  const collage = useMemo(
    () =>
      layoutCollage(
        (here?.objects ?? []).map((o) => ({ ...o, size: o.label?.size ?? null })),
        wallWidth,
      ),
    [here, wallWidth],
  );

  // Walk down the wall to a fresh acquisition so the visitor sees it go up.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [wallTop, setWallTop] = useState(0);
  useEffect(() => {
    const fresh = collage.placed.find((p) => p.item.id === hung);
    if (fresh && wallTop > 0) {
      scroll.current?.scrollTo({ y: Math.max(0, wallTop + fresh.y - height / 3), animated: true });
    }
  }, [collage, hung, wallTop, height]);

  if (!data || !here) return null;
  const { museum, request } = data;
  const all = data.rooms.flatMap((room) => room.objects);
  // The request is for a museum already open; an acquisition of any kind today answers it.
  const acquiredToday = all.some((o) => requestDateKey(new Date(o.acquiredAt)) === request.dateKey);
  const showRequest = all.length > 0 && !acquiredToday && !request.fulfilled && !request.dismissed;

  const acquire = (forRequest: boolean) =>
    router.push({
      pathname: '/acquire',
      params: {
        ...(forRequest ? { forRequest: '1' } : {}),
        ...(here.id ? { wingId: here.id } : {}),
      },
    });

  const notice = museum.expansionPending ? (
    <>
      <Text variant="caption" color="paperInk">
        {strings.gallery.expanded}
      </Text>
      <View style={styles.noticeActions}>
        <Button
          kind="paper"
          label={strings.gallery.expandedAction}
          onPress={() => router.push('/wings')}
        />
      </View>
    </>
  ) : museum.backupDue ? (
    <>
      <Text variant="caption" color="paperInk">
        {strings.gallery.backup}
      </Text>
      <View style={styles.noticeActions}>
        <Button
          kind="paper"
          label={strings.gallery.backupAction}
          onPress={() =>
            shareCollection(deps).catch(() => confirm(noticeOf(strings.office.exportFailed)))
          }
        />
        <Button
          kind="paper"
          label={strings.gallery.backupLater}
          onPress={() => void setBackupReminded(deps)}
        />
      </View>
    </>
  ) : showRequest ? (
    <>
      <Text variant="caption" color="paperInk">
        {request.text}
      </Text>
      <View style={styles.noticeActions}>
        <Button kind="paper" label={strings.vocabulary.acquire} onPress={() => acquire(true)} />
        <Button
          kind="paper"
          label={strings.gallery.requestDismiss}
          onPress={() => void dismissRequest(deps)}
        />
      </View>
    </>
  ) : null;

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.wall }]}>
      <StatusBar style="light" />
      <ScrollView
        ref={scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 140 }]}
      >
        <View style={styles.titleRow}>
          <Text
            variant="display"
            style={styles.roomTitle}
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
          >
            {here.name}
          </Text>
          <View style={styles.buttons}>
            <RoundButton icon="moon" label={strings.gallery.afterHours} href="/night" />
            {all.length > 0 ? (
              <RoundButton icon="share" label={strings.gallery.share} href="/poster" />
            ) : null}
          </View>
        </View>

        {/* The museum's name is a plaque under the room, whole, not squeezed beside the buttons. */}
        <Text variant="maker" style={styles.museum}>
          {museum.name}
        </Text>
        <Text variant="caption" color="inkSoft">
          {strings.gallery.onDisplay(here.objects.length).replace('\n', ' ')}
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel={strings.gallery.rooms}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chips}
        >
          {data.rooms.map((room, i) => {
            const selected = room === here;
            return (
              <Pressable
                key={room.id ?? 'main-hall'}
                onPress={() => {
                  void feel.tick();
                  setRoomIndex(i);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                style={[styles.chip, { backgroundColor: selected ? colors.card : colors.mat }]}
              >
                <Text variant="button" color={selected ? 'paperInk' : 'ink'}>
                  {room.name}
                </Text>
              </Pressable>
            );
          })}
          {/* Offered only once wings can be opened, so the chip never leads to a locked door. */}
          {museum.wingsUnlocked ? (
            <Pressable
              onPress={() => router.push('/wings')}
              accessibilityRole="link"
              style={[styles.chip, styles.newChip, { borderColor: colors.inkSoft }]}
            >
              <Text variant="button">{strings.gallery.newWing}</Text>
            </Pressable>
          ) : null}
        </ScrollView>

        {notice ? (
          <View style={[styles.notice, { backgroundColor: colors.card }]}>{notice}</View>
        ) : null}

        {here.objects.length === 0 ? (
          <View style={[styles.empty, { borderColor: colors.inkSoft }]}>
            <Text color="ink" style={styles.emptyText}>
              {strings.gallery.empty}
            </Text>
            <Button label={strings.gallery.acquireFirst} onPress={() => acquire(false)} />
          </View>
        ) : (
          <View
            onLayout={(e) => setWallTop(e.nativeEvent.layout.y)}
            style={{ height: collage.height + spacing.xl }}
          >
            {/* shortcut: every sticker is mounted; virtualise when a room runs to hundreds of objects. */}
            {collage.placed.map((placed) => (
              <WallSticker
                key={placed.item.id}
                placed={placed}
                fresh={placed.item.id === hung}
                online={online}
                reduceMotion={reduceMotion}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <WallFade width={width} />
      <Toolbar bottom={insets.bottom + spacing.md} onAcquire={() => acquire(false)} />
    </SafeAreaView>
  );
}

/**
 * A new acquisition is slapped onto the wall: thrown from above and larger, it accelerates
 * into place and stops dead. It waits for the walk down the wall to reach it.
 */
const SLAP_AFTER_SCROLL = '450ms';
const slapOnto = css.keyframes({
  from: { opacity: 0, transform: [{ translateY: -120 }, { scale: 1.8 }, { rotate: '-12deg' }] },
  '30%': { opacity: 1 },
  to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }, { rotate: '0deg' }] },
});
const motion = css.create({
  slap: {
    animationName: slapOnto,
    animationDuration: '360ms',
    animationDelay: SLAP_AFTER_SCROLL,
    // Accelerating to the end: the impact is the last frame.
    animationTimingFunction: 'ease-in',
    // Hidden at its starting point during the delay, rather than shown in place and then thrown.
    animationFillMode: 'backwards',
  },
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: screenMargin, paddingTop: spacing.md },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  museum: { marginTop: spacing.sm },
  round: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: minTouchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  roomTitle: { flex: 1, fontSize: 60, lineHeight: 58, letterSpacing: -2 },
  chipsScroll: { marginHorizontal: -screenMargin, marginTop: spacing.lg },
  chips: { paddingHorizontal: screenMargin, gap: spacing.sm },
  chip: {
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: pillRadius,
    justifyContent: 'center',
  },
  newChip: { borderWidth: 1.5, borderStyle: 'dashed' },
  notice: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    paddingBottom: spacing.sm,
    borderRadius: cardRadius,
    gap: spacing.sm,
  },
  noticeActions: { flexDirection: 'row', flexWrap: 'wrap' },
  empty: {
    marginTop: spacing.xl,
    minHeight: 280,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  emptyText: { textAlign: 'center' },
  placed: { position: 'absolute', marginTop: spacing.xl },
  square: { aspectRatio: 1 },
  tag: {
    position: 'absolute',
    top: '6%',
    left: '4%',
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 2px 6px rgba(10,16,60,0.3)',
  },
  dot: {
    position: 'absolute',
    top: '6%',
    right: '6%',
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 3,
  },
  status: {
    marginTop: -spacing.md,
    padding: spacing.sm,
    paddingBottom: 0,
    borderRadius: 14,
    gap: spacing.xs,
  },
  fade: { position: 'absolute', left: 0, bottom: 0, height: FADE },
  toolbar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    height: 72,
    borderRadius: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    boxShadow: '0px 10px 24px rgba(10,16,60,0.4)',
  },
  door: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 64 },
  doorWord: { lineHeight: 18 },
  pressed: { opacity: 0.6, transform: [{ scale: 0.94 }] },
  fab: {
    width: FAB,
    height: FAB,
    marginTop: -34,
    marginHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabDown: { transform: [{ scale: 0.92 }, { rotate: '12deg' }] },
});
